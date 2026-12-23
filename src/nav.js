// Compass sums for the heading strip and the radar. No browser code.
const RAD = Math.PI / 180;

// Which way the back camera looks, 0 = north, from earth-referenced sensor angles.
export function compassHeading(alpha, beta, gamma) {
  const [a, b, g] = [alpha * RAD, beta * RAD, gamma * RAD];
  const east = -(Math.cos(a) * Math.sin(g) + Math.cos(g) * Math.sin(a) * Math.sin(b));
  const north = -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.cos(g) * Math.sin(b));
  if (Math.hypot(east, north) < 0.2) return null;
  return (Math.atan2(east, north) / RAD + 360) % 360;
}

// The shortest turn from one heading to another: negative is left.
export const between = (from, to) => ((to - from) % 360 + 540) % 360 - 180;

export const cardinal = heading => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(heading / 45) % 8];
