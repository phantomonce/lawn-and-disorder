// Armour in the world: a floating vest found with the motion sensor, or a printed QR card.
import * as B from './bugs.js';
import { motion } from './motion.js';
import { locateQR } from './qr.js';
import { createPickup, stepFloating, takeCard } from './pickup.js';
import { CONFIG } from './config.js';

export const CARD_TEXT = 'LAD-ARMOR-1';

const VEST = `<svg viewBox="0 0 100 100"><path d="M28 14l12-6q10 14 20 0l12 6 4 24 10 8-4 44q-32 10-64 0l-4-44 10-8z" fill="#3f6fa8" stroke="#dff0ff" stroke-width="4"/><path d="M30 52h40M31 66h38" stroke="#14304f" stroke-width="6"/><path d="M50 24v18M41 33h18" stroke="#fff" stroke-width="5"/></svg>`;

export function createArmor(el, arrow) {
  let pickup = null, where = null, cards = false, lastScan = 0, scanning = false, found = false;
  el.innerHTML = VEST;

  const hide = () => { el.hidden = true; arrow.hidden = true; };

  async function scan(video) {
    scanning = true;
    try {
      const code = await locateQR(video, 800);
      // The crosshair (middle of the picture) must be on or near the card.
      if (code?.text === CARD_TEXT && Math.abs(code.x) <= code.w && Math.abs(code.y) <= code.h) found = true;
    } catch (e) {
      console.error(e);
    }
    scanning = false;
  }

  return {
    start(now, useCards) {
      pickup = createPickup(now);
      cards = useCards;
      where = null;
      found = false;
      hide();
    },
    stop() { pickup = null; hide(); },

    // Returns true when armour has just been collected. wanted = armour not full and player up.
    update({ now, wanted, video, portrait, width, height }) {
      if (!pickup) return false;
      if (cards) {
        if (found) { found = false; return takeCard(pickup, now, wanted); }
        if (wanted && !scanning && now >= pickup.spawnAt && now - lastScan > 350 && video.readyState >= 2) {
          lastScan = now;
          scan(video);
        }
        return false;
      }
      const angles = motion.angles();
      if (!angles) { hide(); return false; }
      const view = B.basis(...angles, motion.screenAngle(portrait));
      if (!pickup.present) { where = null; hide(); return stepFloating(pickup, now, false, wanted); }
      // Placed off to one side, so it has to be looked for.
      where ??= B.direction(B.heading(view) + (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 100), -8 + Math.random() * 16);
      const p = B.toCamera(view, where);
      const focal = Math.max(width, height) / 2 / Math.tan(CONFIG.cameraFovDeg * Math.PI / 360);
      const x = p.x / p.z * focal, y = -p.y / p.z * focal;
      const seen = p.z > 0.2 && Math.abs(x) < width / 2 && Math.abs(y) < height / 2;
      el.hidden = !seen;
      arrow.hidden = seen;
      const aimed = B.angleOff(p) <= 8;
      const took = stepFloating(pickup, now, aimed, wanted);
      if (seen) {
        el.style.transform = `translate(${x}px, ${y}px)`;
        el.style.setProperty('--fill', `${pickup.since ? (now - pickup.since) / CONFIG.pickupHoldMs * 360 : 0}deg`);
      } else {
        arrow.style.transform = `rotate(${Math.atan2(-p.y, p.x || 1e-6)}rad) translateX(120px)`;
      }
      return took;
    },
  };
}
