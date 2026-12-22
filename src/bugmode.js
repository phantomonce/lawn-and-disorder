// Bug Hunt: motion sensor in, drawn bugs out.
import { CONFIG } from './config.js';
import * as B from './bugs.js';

const wings = '<g class="wings"><ellipse cx="30" cy="34" rx="24" ry="11" transform="rotate(30 30 34)"/><ellipse cx="70" cy="34" rx="24" ry="11" transform="rotate(-30 70 34)"/></g>';
const legs = '<path d="M38 52L16 46M38 62L14 68M40 70L24 90M62 52L84 46M62 62L86 68M60 70L76 90" stroke="#111" stroke-width="3" fill="none"/>';
const ART = {
  fly: `${legs}${wings}<ellipse cx="50" cy="62" rx="15" ry="22" fill="#222"/><circle cx="50" cy="38" r="11" fill="#333"/><circle cx="43" cy="33" r="6" fill="#c22"/><circle cx="57" cy="33" r="6" fill="#c22"/>`,
  mosquito: `${legs}${wings}<ellipse cx="50" cy="64" rx="7" ry="26" fill="#5b4a3a"/><circle cx="50" cy="36" r="8" fill="#333"/><path d="M50 30V6" stroke="#111" stroke-width="2.5"/>`,
  wasp: `${legs}${wings}<ellipse cx="50" cy="66" rx="17" ry="24" fill="#f6c21c"/><path d="M35 58h30M34 70h32M39 81h22" stroke="#111" stroke-width="6"/><circle cx="50" cy="38" r="12" fill="#222"/><path d="M50 90v9" stroke="#111" stroke-width="3"/>`,
  beetle: `${legs}<ellipse cx="50" cy="60" rx="27" ry="31" fill="#1f6f4a"/><path d="M50 32v59" stroke="#0b2c1d" stroke-width="3"/><circle cx="50" cy="28" r="12" fill="#14432d"/><path d="M42 18L30 6M58 18L70 6" stroke="#111" stroke-width="3"/>`,
};

export function createBugMode(layer, arrow) {
  let angles = null, bugs = [], view = null;
  const onTurn = e => { if (e.beta != null) angles = [e.alpha ?? 0, e.beta, e.gamma ?? 0]; };

  // A portrait page is drawn sideways (see styles.css), which matches a screen angle of 90.
  const screenAngle = portrait => portrait ? 90 : (screen.orientation?.angle ?? window.orientation ?? 90);

  function add(spread) {
    const bug = B.spawn(view, spread);
    bug.el = document.createElement('div');
    bug.el.className = 'bug';
    bug.el.innerHTML = `<svg viewBox="0 0 100 100">${ART[bug.kind.name]}</svg>`;
    layer.append(bug.el);
    bugs.push(bug);
  }

  return {
    // Call directly from a tap: iPhone only asks for motion access then.
    start() {
      this.stop();
      // A refusal shows up as no readings, which main.js reports.
      window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
      addEventListener('deviceorientation', onTurn);
    },
    stop() {
      removeEventListener('deviceorientation', onTurn);
      layer.replaceChildren();
      arrow.hidden = true;
      angles = view = null;
      bugs = [];
    },
    hasMotion: () => angles !== null,

    update(now, portrait, width, height) {
      if (!angles) return;
      view = B.basis(...angles, screenAngle(portrait));
      // The first bug starts just in front, so there is something to see at once.
      if (!bugs.length) add(15);
      while (bugs.length < CONFIG.bugCount) add(180);
      const focal = Math.max(width, height) / 2 / Math.tan(CONFIG.cameraFovDeg * Math.PI / 360);
      let visible = false, nearest = null;
      for (const bug of bugs) {
        const p = B.toCamera(view, B.position(bug, now));
        const x = p.x / p.z * focal, y = -p.y / p.z * focal;
        const onScreen = p.z > 0.2 && Math.abs(x) < width / 2 && Math.abs(y) < height / 2;
        bug.el.hidden = !onScreen;
        if (onScreen) {
          const px = 2 * focal * Math.tan(bug.kind.size * Math.PI / 180);
          bug.el.style.width = bug.el.style.height = `${px}px`;
          bug.el.style.transform = `translate(${x - px / 2}px, ${y - px / 2}px)`;
          visible = true;
        } else if (!nearest || B.angleOff(p) < B.angleOff(nearest)) {
          nearest = p;
        }
      }
      // Nothing in sight: point the way to the closest one.
      arrow.hidden = visible || !nearest;
      if (!arrow.hidden) arrow.style.transform = `rotate(${Math.atan2(-nearest.y, nearest.x || 1e-6)}rad) translateX(90px)`;
    },

    // Returns the name of the bug hit, or null.
    shoot(now) {
      if (!view) return null;
      const i = B.shotBug(bugs, view, now);
      if (i < 0) return null;
      const [bug] = bugs.splice(i, 1);
      bug.el.remove();
      return bug.kind.name;
    },
  };
}
