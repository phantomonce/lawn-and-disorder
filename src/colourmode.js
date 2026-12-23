// The colour scan test: scan up to six shirts, then see whether the game can tell them apart.
import { isHit } from './targeting.js';
import { average, match, tooClose, colourName, MAX_PLAYERS } from './colour.js';

const SAMPLES = 4, SCAN_MS = 8000;

export function createColourMode(panel, list, scanButton, clearButton, note) {
  // Kept until Clear or the app is closed, so you can leave and come back.
  let players = [], reading = null, message = '', messageUntil = 0;

  const say = (text, now) => { message = text; messageUntil = now + 4000; note.textContent = text; };

  function draw() {
    list.replaceChildren(...players.map(p => Object.assign(document.createElement('li'), { textContent: `${p.name} · ${p.colour}` })));
    scanButton.disabled = !!reading || players.length >= MAX_PLAYERS;
    scanButton.textContent = reading ? 'Hold on them…' : players.length >= MAX_PLAYERS ? 'Six scanned' : `Scan Player ${players.length + 1}`;
  }

  function finish(now) {
    const got = reading.sigs;
    reading = null;
    if (got.length < 2) say('Could not read a shirt. Keep the crosshair on their chest.', now);
    else {
      const sig = average(got), taken = tooClose(sig, players);
      if (taken) say(`Too close to ${taken.name} (${taken.colour}). Use another colour.`, now);
      else {
        players.push({ name: `Player ${players.length + 1}`, colour: colourName(sig), sig });
        say(`Saved ${players.at(-1).name} · ${players.at(-1).colour}`, now);
      }
    }
    draw();
  }

  scanButton.addEventListener('click', () => { reading = { sigs: [], until: performance.now() + SCAN_MS }; draw(); });
  clearButton.addEventListener('click', () => { players = []; reading = null; note.textContent = message = ''; draw(); });

  return {
    start() { panel.hidden = false; reading = null; message = ''; note.textContent = 'Aim at a player’s chest and tap Scan.'; draw(); },
    stop() { panel.hidden = true; reading = null; },

    // One finished look at the camera picture.
    look({ boxes, size }, now) {
      const box = isHit(boxes, size);
      const sig = box?.colour;
      if (reading) {
        if (sig) reading.sigs.push(sig);
        if (reading.sigs.length >= SAMPLES || now > reading.until) finish(now);
        return;
      }
      if (now < messageUntil || !sig) return;
      const best = match(sig, players);
      note.textContent = !best ? `Sees: ${colourName(sig)}`
        : best.sure ? `${best.name} · ${best.colour} · ${Math.round(best.score * 100)}%`
        : `Not sure · sees ${colourName(sig)} · closest ${best.name} ${Math.round(best.score * 100)}%`;
    },

    // Who a shot at this box would count against, or nothing.
    who(box) {
      const best = box.colour && match(box.colour, players);
      return best?.sure ? best.name : null;
    },
  };
}
