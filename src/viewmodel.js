// Puts the rendered arms and gun on screen, drawing them again only when the choice changes.
import { renderViewmodel } from './viewmodel3d.js';
import { loadLoadout } from './loadout.js';
import { loadCharacter } from './character.js';

export function createViewmodel() {
  let drawn = '';
  return {
    prepare() {
      const loadout = loadLoadout(), operator = loadCharacter();
      const key = JSON.stringify([loadout, operator]);
      if (key === drawn) return;
      try {
        const v = renderViewmodel(loadout, operator);
        const $ = id => document.getElementById(id);
        $('carry').replaceChildren(v.mag, v.leftmag);
        $('gun-body').replaceChildren(v.body);
        $('lefthand').replaceChildren(v.left, v.leftfree);
        Object.assign($('muzzle').style, { left: `${v.muzzle.x * 100}%`, top: `${v.muzzle.y * 100}%` });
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
