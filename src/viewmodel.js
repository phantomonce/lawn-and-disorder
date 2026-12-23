// Puts the rendered arms and gun on screen, drawing them again only when the choice changes.
import { renderViewmodel } from './viewmodel3d.js';
import { loadLoadout } from './loadout.js';
import { loadCharacter } from './character.js';

export function createViewmodel() {
  let drawn = '', muzzles = null, aiming = false;
  const $ = id => document.getElementById(id);
  const placeMuzzle = () => {
    const p = muzzles && (aiming && muzzles.aim || muzzles.hip);
    if (p) Object.assign($('muzzle').style, { left: `${p.x * 100}%`, top: `${p.y * 100}%` });
  };
  return {
    // Look down the sights. A scope replaces the gun with its own view.
    aim(on) {
      if (on === aiming) return;
      aiming = on;
      const scope = loadLoadout().optic === 'scope';
      $('game').classList.toggle('aiming', on);
      $('game').classList.toggle('scoped', on && scope);
      $('game').dataset.optic = loadLoadout().optic;
      placeMuzzle();
    },
    prepare() {
      const loadout = loadLoadout(), operator = loadCharacter();
      const key = JSON.stringify([loadout, operator]);
      if (key === drawn) return;
      try {
        const v = renderViewmodel(loadout, operator);
        $('carry').replaceChildren(v.mag, v.leftmag);
        $('gun-body').replaceChildren(v.body);
        $('lefthand').replaceChildren(v.left, v.leftfree);
        $('aim-view').replaceChildren(...(v.aim ? [v.aim] : []));
        muzzles = { hip: v.muzzle, aim: v.aimMuzzle };
        placeMuzzle();
        Object.assign($('shell').style, { left: `${v.port.x * 100}%`, top: `${v.port.y * 100}%` });
        $('gun').style.setProperty('--port-x', `${(v.port.x - v.hold.x) * 100}%`);
        $('gun').style.setProperty('--port-y', `${(v.port.y - v.hold.y) * 100}%`);
        drawn = key;
      } catch (e) {
        console.error('Could not draw the gun', e);   // the game still plays without it
      }
    },
  };
}
