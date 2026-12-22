// The detector looks at a centred square of the camera frame, so the
// crosshair is always the centre of that square.
export function cropRect(videoW, videoH, zoom) {
  const size = Math.round(Math.min(videoW, videoH) * zoom);
  return { x: Math.round((videoW - size) / 2), y: Math.round((videoH - size) / 2), size };
}

export function isHit(boxes, size) {
  const c = size / 2;
  return boxes.find(b =>
    c >= b.x + b.w * 0.2 && c <= b.x + b.w * 0.8 && c >= b.y && c <= b.y + b.h) || null;
}
