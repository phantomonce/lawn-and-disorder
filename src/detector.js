import { FilesetResolver, ObjectDetector } from '../vendor/mediapipe/vision_bundle.mjs';
import { CONFIG } from './config.js';
import { cropRect, ANIMALS } from './targeting.js';
import { signature, torso } from './colour.js';

const url = path => new URL(path, import.meta.url).href;

// Also runs inside a worker, where there is no document.
const blankCanvas = (size = 1) => {
  if (typeof document === 'undefined') return new OffscreenCanvas(size, size);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
};

// cpuOnly is used to rebuild after the GPU has failed mid-game.
export async function createDetector({ cpuOnly = false } = {}) {
  const files = await FilesetResolver.forVisionTasks(url('../vendor/mediapipe/wasm'));
  const make = delegate => ObjectDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: url('../models/efficientdet_lite0.tflite'), delegate },
    runningMode: 'IMAGE',
    scoreThreshold: CONFIG.detectScore,
    categoryAllowlist: ['person', ...ANIMALS],
  });
  // A GPU can load fine and still fail on the first picture, so try one before trusting it.
  const gpu = async () => {
    const m = await make('GPU');
    const blank = blankCanvas(320);
    m.detect(blank);
    return m;
  };
  const model = cpuOnly ? await make('CPU') : await gpu().catch(() => make('CPU'));
  const canvas = blankCanvas();
  const ctx = canvas.getContext('2d');

  return {
    // portrait: the page is portrait but the phone is held sideways, so turn the picture upright.
    detect(video, portrait, zoom, colours) {
      // A video element, or a frame already copied out of one.
      const { x, y, size } = cropRect(video.videoWidth ?? video.width, video.videoHeight ?? video.height, zoom);
      canvas.width = canvas.height = size;
      ctx.save();
      ctx.translate(size / 2, size / 2);
      if (portrait) ctx.rotate(-Math.PI / 2);
      ctx.drawImage(video, x, y, size, size, -size / 2, -size / 2, size, size);
      ctx.restore();
      const boxes = model.detect(canvas).detections.map(d => ({
        x: d.boundingBox.originX, y: d.boundingBox.originY,
        w: d.boundingBox.width, h: d.boundingBox.height,
        label: d.categories[0].categoryName, score: d.categories[0].score,
      }));
      // Shirt colours are read from the same picture the people were found in.
      if (colours) for (const box of boxes) {
        const area = box.label === 'person' && torso(box, size);
        if (area) box.colour = signature(ctx.getImageData(area.x, area.y, area.w, area.h).data);
      }
      return { boxes, size };
    },
  };
}
