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

// passes holds the latest result of each zoom level. A distant target shows up
// only in the zoomed one, so any pass that is still fresh can score the hit.
export function freshHit(passes, now, maxAge, edge) {
  for (const p of passes) {
    const box = p && now - p.at <= maxAge && isHit(p.boxes, p.size, edge);
    if (box) return box;
  }
  return null;
}

// Looks happen in the background, so a sighting must stay good until the next one
// can arrive: the slower the phone, the longer.
export const freshFor = (base, lookTook) => base + lookTook;
