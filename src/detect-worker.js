// Person detection runs here, so a slow phone never freezes what is drawn.
// A classic worker on purpose: MediaPipe loads its wasm with importScripts.
let detector = null;

onmessage = async ({ data }) => {
  const { id, frame, portrait, zoom, colours, cpuOnly } = data;
  try {
    if (!frame) {
      const { createDetector } = await import('./detector.js');
      detector = await createDetector({ cpuOnly });
      postMessage({ id });
    } else {
      postMessage({ id, result: detector.detect(frame, portrait, zoom, colours) });
    }
  } catch (e) {
    postMessage({ id, error: String(e?.message || e) });
  }
  frame?.close();
};
