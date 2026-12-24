// Person detection runs here, so a slow phone never freezes what is drawn.
// A classic worker on purpose: MediaPipe loads its wasm with importScripts.
// The detection library reports usage figures to Google on its own. Nothing about play may be
// sent without the player knowing, so answer that one request here and send nothing.
// The page's security policy does not cover this worker, so it has to be done in code.
const send = self.fetch.bind(self);
self.fetch = (input, init) => String(input?.url ?? input).startsWith('https://odml.pa.googleapis.com/')
  ? Promise.resolve(new Response())
  : send(input, init);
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
