import { FilesetResolver, ObjectDetector } from '../vendor/mediapipe/vision_bundle.mjs';
import { CONFIG } from './config.js';
import { cropRect, ANIMALS } from './targeting.js';

const url = path => new URL(path, import.meta.url).href;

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
    const blank = document.createElement('canvas');
    blank.width = blank.height = 320;
    m.detect(blank);
    return m;
  };
  const model = cpuOnly ? await make('CPU') : await gpu().catch(() => make('CPU'));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  return {
    // portrait: the page is portrait but the phone is held sideways, so turn the picture upright.
    detect(video, portrait) {
      const { x, y, size } = cropRect(video.videoWidth, video.videoHeight, CONFIG.detectZoom);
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
      return { boxes, size };
    },
  };
}
