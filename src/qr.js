// Show a QR code, or read one with the camera.
import qrcode from '../vendor/net/qrcode.mjs';
import { loadScript } from './net/code.js';

export function drawQR(canvas, text) {
  const qr = qrcode(0, 'L');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), cell = 6, quiet = 4 * cell;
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
