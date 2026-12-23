// Phone positions for the outdoor radar. Only used when the player switches it on.
const RAD = Math.PI / 180, EARTH = 6371000;
// A phone standing still may not report again for a while, so ask now and then, and
// keep the last answer for up to a minute.
const FRESH_MS = 60000, ASK_MS = 10000;

export const validPos = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;

// Metres and compass bearing from one [latitude, longitude] to another; flat-earth is fine at game range.
export function offset(from, to) {
  const north = (to[0] - from[0]) * RAD * EARTH, east = (to[1] - from[1]) * RAD * EARTH * Math.cos(from[0] * RAD);
  return { distance: Math.hypot(north, east), bearing: (Math.atan2(east, north) / RAD + 360) % 360 };
}

let watch = null, asking = null, last = null;
export const geo = {
  start(onError) {
    if (watch !== null || !navigator.geolocation) return;
    const got = ({ coords }) => { last = { pos: [+coords.latitude.toFixed(6), +coords.longitude.toFixed(6)], accuracy: coords.accuracy, at: Date.now() }; };
    const options = { enableHighAccuracy: true, maximumAge: 1000 };
    watch = navigator.geolocation.watchPosition(got, e => onError?.(e), options);
    asking = setInterval(() => navigator.geolocation.getCurrentPosition(got, () => {}, options), ASK_MS);
  },
  // Only to make the phone ask for permission while we are still in the menu.
  allow(onError) { navigator.geolocation?.getCurrentPosition(() => {}, e => onError?.(e)); },
  stop() {
    if (watch !== null) navigator.geolocation.clearWatch(watch);
    clearInterval(asking);
    watch = asking = last = null;
  },
  // null until there is a recent fix.
  fix: () => (last && Date.now() - last.at < FRESH_MS ? last : null),
};
