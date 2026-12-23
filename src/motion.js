// The phone's orientation, shared by everything drawn "around" the player.
import { compassHeading } from './nav.js';

let angles = null, earth = null;
const onTurn = e => {
  if (e.beta == null) return;
  angles = [e.alpha ?? 0, e.beta, e.gamma ?? 0];
  // iPhone gives its compass here; Android sends a separate event.
  if (e.webkitCompassHeading != null) earth = [360 - e.webkitCompassHeading, e.beta, e.gamma ?? 0];
};
const onEarth = e => { if (e.beta != null && e.alpha != null) earth = [e.alpha, e.beta, e.gamma ?? 0]; };

export const motion = {
  // Call directly from a tap: iPhone only asks for motion access then.
  start() {
    window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
    addEventListener('deviceorientation', onTurn);
    addEventListener('deviceorientationabsolute', onEarth);
  },
  angles: () => angles,
  compass: () => earth && compassHeading(...earth),
  // A portrait page is drawn sideways (see styles.css), which matches a screen angle of 90.
  screenAngle: portrait => portrait ? 90 : (screen.orientation?.angle ?? window.orientation ?? 90),
};
