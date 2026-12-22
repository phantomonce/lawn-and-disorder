// Show a QR code, or read one with the camera.
import qrcode from '../vendor/net/qrcode.mjs';
import { loadScript } from './net/code.js';

export function drawQR(canvas, text, cell = 6) {
  const qr = qrcode(0, 'L');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), quiet = 4 * cell;
  canvas.width = canvas.height = n * cell + 2 * quiet;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(quiet + c * cell, quiet + r * cell, cell, cell);
}

export async function readQR(source, width, height) {
  if (!window.jsQR) await loadScript(new URL('../vendor/net/jsQR.js', import.meta.url).href);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, width, height);
  return window.jsQR(ctx.getImageData(0, 0, width, height).data, width, height)?.data ?? null;
}

// A code in the picture: its text, plus where it sits relative to the picture's middle
// (x, y = its centre; w, h = its size; all in scanned pixels). Null if none.
export async function locateQR(video, maxWidth) {
  if (!window.jsQR) await loadScript(new URL('../vendor/net/jsQR.js', import.meta.url).href);
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const width = Math.round(video.videoWidth * scale), height = Math.round(video.videoHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, width, height);
  const code = window.jsQR(ctx.getImageData(0, 0, width, height).data, width, height);
  if (!code) return null;
  const l = code.location;
  const xs = [l.topLeftCorner, l.topRightCorner, l.bottomLeftCorner, l.bottomRightCorner];
  const span = k => [Math.min(...xs.map(p => p[k])), Math.max(...xs.map(p => p[k]))];
  const [x0, x1] = span('x'), [y0, y1] = span('y');
  return { text: code.data, x: (x0 + x1) / 2 - width / 2, y: (y0 + y1) / 2 - height / 2, w: x1 - x0, h: y1 - y0 };
}

// Resolves with the first pairing code seen, or null once cancelled() is true.
export async function scanQR(video, cancelled) {
  // A code can fail to read at one scale and read at the next, so take turns.
  const widths = [1024, 800, 1280];
  for (let i = 0; !cancelled(); i++) {
    if (video.readyState >= 2) {
      const scale = Math.min(1, widths[i % widths.length] / video.videoWidth);
      const text = await readQR(video, Math.round(video.videoWidth * scale), Math.round(video.videoHeight * scale));
      if (text?.startsWith('LD1')) return text;
    }
    await new Promise(resolve => setTimeout(resolve, 120));
  }
  return null;
}
