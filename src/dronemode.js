// Draws the drones where the motion sensor says they are.
import { CONFIG } from './config.js';
import { basis, toCamera, angleOff } from './bugs.js';
import { createSwarm, aimOf, size, DRONE } from './drones.js';
import { motion } from './motion.js';

const ART = `<svg viewBox="0 0 100 70">
<g stroke="#15171a" stroke-width="5"><path d="M30 35L12 20M70 35L88 20M30 40L14 55M70 40L86 55"/></g>
<g class="rotor" fill="#cfd8e0" opacity=".6"><ellipse cx="12" cy="18" rx="12" ry="3"/><ellipse cx="88" cy="18" rx="12" ry="3"/><ellipse cx="14" cy="56" rx="11" ry="3"/><ellipse cx="86" cy="56" rx="11" ry="3"/></g>
<path d="M30 28h40l8 12-10 16H32L22 40z" fill="#2b2f36" stroke="#0c0d0f" stroke-width="3"/>
<circle class="eye" cx="50" cy="41" r="9" fill="#e8483f" stroke="#0c0d0f" stroke-width="3"/>
<path d="M44 57h12v9H44z" fill="#15171a"/></svg>`;

export function createDroneMode(layer, arrow) {
  const swarm = createSwarm(), made = new Map();
  let view = null, clock = 0;

  function redraw(now, width, height) {
    const focal = Math.max(width, height) / 2 / Math.tan(CONFIG.cameraFovDeg * Math.PI / 360);
    const live = new Set(swarm.drones);
    for (const [drone, el] of made) if (!live.has(drone)) { el.remove(); made.delete(drone); }
    let visible = false, point = null, rank = Infinity;
    for (const drone of swarm.drones) {
      let el = made.get(drone);
      if (!el) {
        el = Object.assign(document.createElement('div'), { className: 'drone', innerHTML: ART });
        layer.append(el);
        made.set(drone, el);
      }
      const p = toCamera(view, aimOf(drone, now));
      const x = p.x / p.z * focal, y = -p.y / p.z * focal;
      const onScreen = p.z > 0.2 && Math.abs(x) < width / 2 && Math.abs(y) < height / 2;
      el.hidden = !onScreen;
      el.classList.toggle('charging', drone.charging);
      if (onScreen) {
        const px = 2 * focal * Math.tan(size(drone) * Math.PI / 180);
        el.style.width = `${px}px`;
        el.style.transform = `translate(${x - px / 2}px, ${y - px * 0.35}px)`;
        visible = true;
      }
      // Point at one about to shoot before the nearest one.
      const score = angleOff(p) - (drone.charging ? 1000 : 0);
      if (!onScreen && score < rank) { rank = score; point = p; }
    }
    arrow.hidden = !point || (visible && rank >= 0);
    if (!arrow.hidden) arrow.style.transform = `rotate(${Math.atan2(-point.y, point.x || 1e-6)}rad) translateX(90px)`;
  }

  function stop() {
    swarm.clear();
    made.clear();
    layer.replaceChildren();
    arrow.hidden = true;
    view = null;
  }

  return {
    stop,
    // Returns the damage done to the player.
    update(now, dt, wave, portrait, width, height) {
      clock = now;
      const angles = motion.angles();
      if (!angles) return 0;
      view = basis(...angles, motion.screenAngle(portrait));
      const damage = swarm.step(view, wave, now, dt);
      redraw(now, width, height);
      return damage;
    },
    // Where each drone is compared with the way we are looking, for the radar.
    blips: () => (view ? swarm.drones.map(d => {
      const p = toCamera(view, aimOf(d, clock));
      return { angle: Math.atan2(p.x, p.z) * 180 / Math.PI, range: d.distance / DRONE.far };
    }) : []),
    shoot: gunDamage => view && swarm.shoot(view, clock, gunDamage),
  };
}
