// The page's side of the detection worker. Falls back to detecting on the page
// itself where a worker cannot run it.
import { createDetector } from './detector.js';
import { cropRect } from './targeting.js';

const TIMEOUT = 15000;

async function inWorker(cpuOnly) {
  const worker = new Worker(new URL('./detect-worker.js', import.meta.url));
  const waiting = new Map();
  let next = 0, dead = null;
  const fail = error => {
    dead = error;
    for (const w of waiting.values()) w.reject(error);
    waiting.clear();
    worker.terminate();
  };
  worker.onmessage = ({ data }) => {
    const w = waiting.get(data.id);
    if (!w) return;
    waiting.delete(data.id);
    clearTimeout(w.timer);
    data.error ? w.reject(new Error(data.error)) : w.resolve(data.result);
  };
  worker.onerror = e => fail(new Error(e.message || 'Detector worker failed'));
  const ask = (message, limit, transfer = []) => new Promise((resolve, reject) => {
    if (dead) return reject(dead);
    const id = ++next;
    waiting.set(id, { resolve, reject, timer: limit && setTimeout(() => fail(new Error('Detector stopped answering')), limit) });
    worker.postMessage({ id, ...message }, transfer);
  });
  // No time limit on loading: a first visit downloads the model.
  await ask({ cpuOnly }).catch(e => { worker.terminate(); throw e; });

  return {
    async detect(video, portrait, zoom, colours) {
      const { x, y, size } = cropRect(video.videoWidth, video.videoHeight, zoom);
      const frame = await createImageBitmap(video, x, y, size, size);
      return ask({ frame, portrait, zoom: 1, colours }, TIMEOUT, [frame]);
    },
    close: () => fail(new Error('Detector closed')),
  };
}

export async function createBackgroundDetector(options) {
  try {
    return await inWorker(options?.cpuOnly);
  } catch (e) {
    console.warn('Detecting on the page instead:', e);
    const local = await createDetector(options);
    return { detect: async (...args) => local.detect(...args), close() {} };
  }
}
