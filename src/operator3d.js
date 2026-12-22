// The operator on the menu: waist up, holding the chosen gun, wearing the chosen look.
import * as THREE from '../vendor/three/three.module.js';
import { materials, builder, buildGun, buildMag, stage, disposeAll } from './viewmodel3d.js';
import { cleanLoadout, cleanOperator } from './loadout.js';

const HAIR = { beanie: 0x8a3f17, buzz: 0x2c2118, bandana: 0x1f1a17, ponytail: 0x6b3216, braids: 0x1d1410, bob: 0xb8892a };

function head(b, g, who, mat) {
  const female = who.sex === 'female', { add, box, limb, M } = b;
  const ball = (r, pos, scale, m, geo = new THREE.SphereGeometry(r, 40, 28)) => { const o = add(g, geo, m, pos); o.scale.set(...scale); return o; };
  const cap = (r, pos, scale, m, sweep, tilt) => ball(r, pos, scale, m, new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI * sweep)).rotation.set(tilt, 0, 0);
  ball(1, [0, 1.625, 0], [.098, .128, .108], M.skin);
  ball(1, [0, 1.575, .018], [female ? .058 : .083, female ? .05 : .072, female ? .08 : .085], M.skin);   // jaw
  limb(g, [[0, 1.5, -.01], [0, 1.57, 0]], [female ? .042 : .054, female ? .04 : .05], M.skin);
  for (const x of [-.099, .099]) ball(1, [x, 1.62, -.005], [.014, .03, .02], M.skin);
  for (const x of [-.036, .036]) {
    ball(1, [x, 1.632, .093], [.019, .012, .012], mat.white);
    ball(1, [x * .97, 1.631, .104], [.0075, .0085, .005], mat.iris);
    box(g, [.042, female ? .006 : .01, .012], mat.hair, [x, 1.657, .103], [0, 0, x < 0 ? -.1 : .1], .003);
  }
  limb(g, [[0, 1.635, .104], [0, 1.595, .12]], [.009, .013], M.skin);
  box(g, [.042, female ? .012 : .008, .01], mat.lips, [0, 1.558, .101], [0, 0, 0], .004);

  const dome = (m, sweep = .42, tilt = -.42, grow = 1) => cap(1, [0, 1.642, -.008], [.108 * grow, .128 * grow, .118 * grow], m, sweep, tilt);
  if (who.look === 'beanie') {
    dome(mat.green, .44, -.34, 1.05);
    const brim = add(g, new THREE.TorusGeometry(.106, .013, 10, 40), mat.green2, [0, 1.678, -.004], [Math.PI / 2 - .34, 0, 0]);
    brim.scale.set(1, 1.08, 1);
    box(g, [.034, .016, .006], mat.lime, [.04, 1.745, .082], [0, .3, .6], .003);
  } else if (who.look === 'buzz') dome(mat.hair, .44, -.5, .98);
  else if (who.look === 'bandana') {
    dome(mat.red, .43, -.36, 1.05);
    limb(g, [[.06, 1.69, -.1], [.1, 1.63, -.13], [.11, 1.56, -.11]], [.022, .018, .004], mat.red);
  } else if (who.look === 'ponytail') {
    dome(mat.hair, .5, -.62, 1.06);
    limb(g, [[.02, 1.72, -.1], [.11, 1.67, -.12], [.15, 1.55, -.07], [.13, 1.43, -.01]], [.04, .045, .034, .008], mat.hair);
    ball(.02, [.055, 1.705, -.11], [1, 1, 1], mat.lime);
  } else if (who.look === 'braids') {
    dome(mat.hair, .5, -.6, 1.06);
    for (const x of [-.1, .1]) {
      for (let i = 0; i < 6; i++) ball(.028 - i * .0018, [x + Math.sign(x) * i * .004, 1.6 - i * .038, .005 + i * .012], [1, 1, 1], mat.hair);
      ball(.013, [x * 1.24, 1.372, .08], [1, 1, 1], mat.orange);
    }
  } else {
    dome(mat.hair, .52, -.66, 1.1);
    for (const x of [-.093, .093]) box(g, [.04, .15, .12], mat.hair, [x * 1.08, 1.6, -.028], [0, 0, x < 0 ? -.08 : .08], .019);
    box(g, [.19, .15, .05], mat.hair, [0, 1.6, -.09], [0, 0, 0], .024);
  }
}

function body(b, g, who, mat) {
  const female = who.sex === 'female', { add, box, limb, M } = b;
  const w = female ? .86 : 1;
  const torso = add(g, new THREE.CylinderGeometry(.17, .14, .52, 32), M.cloth, [0, 1.19, -.02]);
  torso.scale.set(1.18 * w, 1, .72);
  const top = add(g, new THREE.SphereGeometry(.17, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.cloth, [0, 1.45, -.02]);
  top.scale.set(1.18 * w, .42, .72);
  box(g, [.29 * w, .29, .09], mat.vest, [0, 1.245, .085], [0, 0, 0], .035);
  for (const x of [-.095 * w, .095 * w]) box(g, [.05, .2, .05], mat.vest, [x, 1.42, .065], [-.45, 0, 0], .018);
  for (const x of [-.085, 0, .085]) box(g, [.07 * w, .09, .045], mat.pouch, [x * w, 1.14, .145], [0, 0, 0], .014);
  box(g, [.33 * w, .05, .22], mat.pouch, [0, .96, -.01], [0, 0, 0], .02);
  box(g, [.06, .022, .006], mat.red, [-.075 * w, 1.335, .133], [0, 0, 0], .002);   // patch
  limb(g, [[0, .96, -.02], [0, .72, -.02]], [.15 * w, .13 * w], M.cloth);
  head(b, g, who, mat);
}

// Arms from the shoulders to wherever the gun's two grips ended up.
function arms(b, g, gun, info, who) {
  const { limb, M } = b, w = who.sex === 'female' ? .86 : 1;
  const at = (x, y, z) => gun.localToWorld(new THREE.Vector3(x, y, z)).toArray();
  const trigger = at(0, -.12, .115), fore = at(0, info.gy - info.gr - .004, info.gz + .03);
  for (const [side, hand, elbow] of [[-1, trigger, [-.34, 1.12, .02]], [1, fore, [.3, 1.08, .06]]]) {
    const shoulder = [side * .2 * w, 1.42, -.02];
    const wrist = hand.map((v, i) => v + (elbow[i] - v) * .2);
    limb(g, [shoulder, elbow, wrist], [.072 * w, .052, .032], M.cloth);
    limb(g, [wrist, hand], [.033, .036], M.glove);
  }
  limb(g, [at(-.035, -.095, .1), at(-.002, -.08, .04)], [.016, .012], M.skin);
  for (let i = 0; i < 4; i++) limb(g, [at(-.035, info.gy - info.gr * .2, info.gz + .06 - i * .024), at(0, info.gy - info.gr - .012, info.gz + .055 - i * .024)], [.015, .012], M.skin);
}

// Returns { set(operator, loadout), move(element), run(bool) }.
export function operatorStand() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const { scene, camera } = stage(renderer, 640, 760, 30);
  renderer.toneMappingExposure = 1.25;
  camera.position.set(0, 1.42, 1.95);
  camera.lookAt(0, 1.34, 0);
  const red = new THREE.DirectionalLight(0xff3b30, 4);
  red.position.set(1.6, 1.8, -1.2);
  const front = new THREE.DirectionalLight(0xffffff, 1.1);
  front.position.set(.3, 1.8, 2);
  front.target.position.set(0, 1.3, 0);
  scene.add(red, front, front.target);
  let holder = null, raf = 0;

  function draw(t) {
    raf = requestAnimationFrame(draw);
    if (!holder) return;
    holder.rotation.y = Math.sin(t / 2300) * .22;
    holder.position.y = Math.sin(t / 900) * .004;
    renderer.render(scene, camera);
  }

  return {
    canvas,
    set(operatorIn, loadoutIn) {
      const who = cleanOperator(operatorIn), loadout = cleanLoadout(loadoutIn);
      if (holder) {
        scene.remove(holder);
        holder.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      }
      const M = materials(loadout, who), b = builder(M);
      const std = (color, roughness = .8) => new THREE.MeshStandardMaterial({ color, roughness });
      const mat = {
        hair: std(HAIR[who.look], .6), white: std(0xf2efe8, .35), iris: std(0x20140e, .2), lips: std(who.sex === 'female' ? 0xa8434c : 0x6e3b32, .5),
        green: std(0x4f7d2a), green2: std(0x3b611d), red: std(0xb3261e), lime: std(0xb6f23a, .4), orange: std(0xff7a18, .4),
        vest: std(0x22252a, .85), pouch: std(0x17191d, .75),
      };
      holder = new THREE.Group();
      body(b, holder, who, mat);
      const gun = new THREE.Group();
      const info = buildGun(b, gun, loadout);
      buildMag(b, gun, loadout);
      gun.position.set(-.07, 1.2, .24);
      gun.lookAt(new THREE.Vector3(-.8, 1.62, .1));   // muzzle down towards the other hip
      holder.add(gun);
      holder.updateMatrixWorld(true);
      arms(b, holder, gun, info, who);
      scene.add(holder);
    },
    move(element) { if (canvas.parentNode !== element) element.prepend(canvas); },
    run(on) {
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(draw);
    },
    dispose() { this.run(false); disposeAll(renderer, scene); canvas.remove(); },
  };
}
