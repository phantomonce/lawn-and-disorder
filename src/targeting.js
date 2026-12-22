// The detector looks at a centred square of the camera frame, so the
// crosshair is always the centre of that square.
export function cropRect(videoW, videoH, zoom) {
  const size = Math.round(Math.min(videoW, videoH) * zoom);
  return { x: Math.round((videoW - size) / 2), y: Math.round((videoH - size) / 2), size };
}

// edge: share of the box width ignored on each side.
export function isHit(boxes, size, edge = 0.2) {
  const c = size / 2;
  return boxes.find(b =>
    c >= b.x + b.w * edge && c <= b.x + b.w * (1 - edge) && c >= b.y && c <= b.y + b.h) || null;
}

export const ANIMALS = ['bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe'];

// Each mode sees only its own targets: hunting never counts a person.
export function targetsFor(mode, boxes, personScore) {
  return boxes.filter(b => mode === 'hunt'
    ? ANIMALS.includes(b.label)
    : b.label === 'person' && b.score >= personScore);
}
