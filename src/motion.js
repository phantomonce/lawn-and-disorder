// The phone's orientation, shared by everything drawn "around" the player.
let angles = null;
const onTurn = e => { if (e.beta != null) angles = [e.alpha ?? 0, e.beta, e.gamma ?? 0]; };

export const motion = {
  // Call directly from a tap: iPhone only asks for motion access then.
  start() {
    window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
    addEventListener('deviceorientation', onTurn);
  },
  angles: () => angles,
  // A portrait page is drawn sideways (see styles.css), which matches a screen angle of 90.
  screenAngle: portrait => portrait ? 90 : (screen.orientation?.angle ?? window.orientation ?? 90),
};
