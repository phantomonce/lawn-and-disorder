// Virtual bugs fixed around the player, found by turning the phone. Pure maths, no browser code.
// World axes follow the DeviceOrientation spec: x east, y north, z up.
const RAD = Math.PI / 180;

export const KINDS = [
  { name: 'fly', size: 4, wobble: 9, speed: 2.6 },
  { name: 'mosquito', size: 4.5, wobble: 7, speed: 1.8 },
  { name: 'wasp', size: 5.5, wobble: 6, speed: 1.3 },
  { name: 'beetle', size: 6, wobble: 3, speed: 0.7 },
];

// Which way the screen's right, up and forward point, from the sensor angles (degrees).
export function basis(alpha, beta, gamma, screenAngle) {
  const [a, b, g] = [alpha * RAD, beta * RAD, gamma * RAD];
  const turn = ([x, y, z]) => {
    [x, z] = [x * Math.cos(g) + z * Math.sin(g), -x * Math.sin(g) + z * Math.cos(g)];
    [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)];
    [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    return [x, y, z];
  };
  const s = screenAngle * RAD;
  return {
    right: turn([Math.cos(s), -Math.sin(s), 0]),
    up: turn([Math.sin(s), Math.cos(s), 0]),
    forward: turn([0, 0, -1]),
  };
}

export const direction = (azimuth, elevation) => [
  Math.cos(elevation * RAD) * Math.sin(azimuth * RAD),
  Math.cos(elevation * RAD) * Math.cos(azimuth * RAD),
  Math.sin(elevation * RAD),
];

export const heading = view => Math.atan2(view.forward[0], view.forward[1]) / RAD;

// spread: how many degrees either side of the current heading a bug may appear.
export function spawn(view, spread = 180, random = Math.random) {
  return {
    kind: KINDS[Math.floor(random() * KINDS.length)],
    azimuth: heading(view) + (random() * 2 - 1) * spread,
    elevation: -15 + random() * 40,
    phase: random() * 100,
  };
}

export function position(bug, now) {
  const t = now / 1000 * bug.kind.speed + bug.phase;
  return direction(
    bug.azimuth + bug.kind.wobble * (Math.sin(t) + 0.5 * Math.sin(2.7 * t)),
    bug.elevation + bug.kind.wobble * 0.6 * Math.cos(1.6 * t));
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// x right, y up, z forward, as seen by the camera.
export const toCamera = (view, dir) => ({ x: dot(dir, view.right), y: dot(dir, view.up), z: dot(dir, view.forward) });

export const angleOff = p => Math.acos(Math.max(-1, Math.min(1, p.z))) / RAD;

// Index of the bug under the crosshair, or -1.
export function shotBug(bugs, view, now) {
  return bugs.findIndex(b => angleOff(toCamera(view, position(b, now))) <= b.kind.size);
}
