// The character on the menu: the chosen clothes and face, holding the chosen gun.
import * as THREE from '../vendor/three/three.module.js';
import { materials, fabric, builder, buildGun, buildMag, stage, disposeAll } from './viewmodel3d.js';
import { cleanLoadout } from './loadout.js';
import { CATEGORIES, HAIR_COLOURS, EYE_COLOURS, cleanCharacter } from './character.js';

const COVERS = ['cap', 'beanie', 'bandana', 'assaulthelmet', 'helmet', 'boonie', 'headset', 'propeller'];
const JAW = { oval: [.068, .064, .082], square: [.087, .072, .086], round: [.09, .066, .082] };

function head(b, g, who, mat) {
  const female = who.sex === 'female', { add, box, limb, M } = b;
  const ball = (r, pos, scale, m, geo = new THREE.SphereGeometry(r, 40, 28)) => { const o = add(g, geo, m, pos); o.scale.set(...scale); return o; };
  const cap = (r, pos, scale, m, sweep, tilt) => ball(r, pos, scale, m, new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI * sweep)).rotation.set(tilt, 0, 0);
  const ring = (r, t, pos, m, rot = [Math.PI / 2, 0, 0]) => add(g, new THREE.TorusGeometry(r, t, 10, 40), m, pos, rot);
  // A point just proud of the face, for paint and scars.
  const skin = (x, y, lift = .001) => [x, y, .108 * Math.sqrt(Math.max(0, 1 - (x / .098) ** 2 - ((y - 1.625) / .128) ** 2)) + lift];
  const jaw = JAW[who.face].map((v, i) => female ? v * [.78, .76, .95][i] : v);

  ball(1, [0, 1.625, 0], [.098, .128, .108], M.skin);
  ball(1, [0, 1.575, .018], jaw, M.skin);
  limb(g, [[0, 1.5, -.01], [0, 1.57, 0]], [female ? .042 : .054, female ? .04 : .05], M.skin);
  for (const x of [-.099, .099]) ball(1, [x, 1.62, -.005], [.014, .03, .02], M.skin);
  for (const x of [-.036, .036]) {
    ball(1, [x, 1.632, .093], [.019, .012, .012], mat.white);
    ball(1, [x * .97, 1.631, .104], [.0075, .0085, .005], mat.iris);
    ball(1, [x * .97, 1.631, .108], [.0032, .0036, .002], mat.pupil);
    box(g, [.042, female ? .006 : .01, .012], mat.hair, [x, 1.657, .103], [0, 0, x < 0 ? -.1 : .1], .003);
  }
  limb(g, [[0, 1.635, .104], [0, 1.595, .12]], [.009, .013], M.skin);
  box(g, [.042, female ? .012 : .008, .01], mat.lips, [0, 1.558, .101], [0, 0, 0], .004);

  if (who.paint === 'stripes') for (const x of [-1, 1]) for (const y of [1.605, 1.58]) limb(g, [skin(x * .078, y + .014), skin(x * .03, y - .008, .003)], [.005, .006], mat.paint);
  if (who.paint === 'band') limb(g, [-.085, -.06, -.03, 0, .03, .06, .085].map(x => skin(x, 1.633, -.002)), Array(7).fill(.012), mat.paint);
  if (who.paint === 'skull') {
    ball(1, [0, 1.565, .02], jaw.map(v => v * 1.03), mat.bone);
    for (const x of [-.028, -.009, .009, .028]) box(g, [.004, .04, .004], mat.paint, [x, 1.548, .02 + jaw[2] * 1.01], [0, 0, 0], .001);
  }
  const scar = { cheek: [[.072, 1.612], [.048, 1.57]], brow: [[.026, 1.685], [.048, 1.638]], lip: [[.022, 1.572], [.012, 1.538]] }[who.scar];
  if (scar) limb(g, scar.map(([x, y]) => skin(x, y, .006)), [.0028, .0028], mat.scar);
  if (who.tattoo === 'teardrop') ball(.006, skin(.056, 1.608, .002), [1, 1.5, .5], mat.ink);
  if (who.tattoo === 'neck') for (const y of [1.525, 1.542]) ring(female ? .042 : .053, .0035, [0, y, -.005], mat.ink);

  if (who.beard === 'stubble') ball(1, [0, 1.571, .019], jaw.map(v => v * 1.012), mat.stubble);
  if (who.beard === 'full') {
    ball(1, [0, 1.548, .03], [jaw[0] * 1.03, jaw[1] * .78, jaw[2]], mat.hair);
    for (const x of [-.072, .072]) limb(g, [[x * 1.2, 1.615, .035], [x, 1.565, .06]], [.012, .02], mat.hair);
  }
  if (who.beard === 'full' || who.beard === 'moustache' || who.beard === 'goatee') limb(g, [[-.03, 1.566, .103], [0, 1.576, .113], [.03, 1.566, .103]], [.005, .009, .005], mat.hair);
  if (who.beard === 'goatee') ball(1, [0, 1.53, .086], [.026, .03, .022], mat.hair);

  const dome = (m, sweep = .42, tilt = -.42, grow = 1) => cap(1, [0, 1.642, -.008], [.108 * grow, .128 * grow, .118 * grow], m, sweep, tilt);
  const hat = who.head, top = !COVERS.includes(hat);
  if (who.hair === 'buzz' && top) dome(mat.hair, .44, -.5, .98);
  else if (who.hair === 'short' && top) { dome(mat.hair, .47, -.56, 1.05); ball(1, [.015, 1.752, .045], [.07, .028, .055], mat.hair); }
  else if (who.hair === 'mohawk' && top) for (let i = 0; i < 7; i++) { const a = -1.1 + i * .37; ball(1, [0, 1.642 + Math.cos(a) * .135, -.008 + Math.sin(a) * .118], [.018, .045, .035], mat.hair).rotation.x = a; }
  else if (who.hair === 'ponytail') {
    if (top) dome(mat.hair, .5, -.62, 1.06);
    limb(g, [[.02, 1.7, -.11], [.11, 1.66, -.12], [.15, 1.55, -.07], [.13, 1.43, -.01]], [.04, .045, .034, .008], mat.hair);
  } else if (who.hair === 'braids') {
    if (top) dome(mat.hair, .5, -.6, 1.06);
    for (const x of [-.1, .1]) {
      for (let i = 0; i < 6; i++) ball(.028 - i * .0018, [x + Math.sign(x) * i * .004, 1.6 - i * .038, .005 + i * .012], [1, 1, 1], mat.hair);
      ball(.013, [x * 1.24, 1.372, .08], [1, 1, 1], mat.orange);
    }
  } else if (who.hair === 'bob') {
    if (top) dome(mat.hair, .52, -.66, 1.1);
    for (const x of [-.093, .093]) box(g, [.04, .15, .12], mat.hair, [x * 1.08, 1.6, -.028], [0, 0, x < 0 ? -.08 : .08], .019);
    box(g, [.19, .15, .05], mat.hair, [0, 1.6, -.09], [0, 0, 0], .024);
  }

  const peak = () => box(g, [.11, .012, .085], mat.head, [0, 1.71, .125], [.12, 0, 0], .006);
  const strap = () => { for (const x of [-1, 1]) limb(g, [[x * .11, 1.66, .02], [x * .09, 1.56, .045], [0, 1.495, .085]], [.006, .006, .006], mat.pouch); };
  if (hat === 'cap' || hat === 'headset') { dome(mat.head, .43, -.34, 1.07); peak(); }
  if (hat === 'headset') {
    for (const x of [-.115, .115]) box(g, [.03, .07, .055], mat.pouch, [x, 1.625, 0], [0, 0, 0], .014);
    ring(.118, .007, [0, 1.65, 0], mat.pouch, [0, 0, 0]);
    limb(g, [[-.118, 1.61, .02], [-.09, 1.56, .09], [-.03, 1.55, .12]], [.005, .005, .011], mat.pouch);
  }
  if (hat === 'beanie') { dome(mat.head, .44, -.34, 1.06); ring(.107, .013, [0, 1.678, -.004], mat.head, [Math.PI / 2 - .34, 0, 0]).scale.set(1, 1.08, 1); }
  if (hat === 'bandana') { dome(mat.head, .43, -.36, 1.06); limb(g, [[.06, 1.69, -.11], [.1, 1.63, -.14], [.11, 1.56, -.12]], [.022, .018, .004], mat.head); }
  if (hat === 'propeller') {
    dome(mat.head, .4, -.2, 1.07);
    limb(g, [[0, 1.775, -.01], [0, 1.815, -.01]], [.004, .004], mat.pouch);
    for (const x of [-.045, .045]) box(g, [.08, .005, .026], mat.yellow, [x, 1.817, -.01], [0, 0, x < 0 ? .12 : -.12], .002);
  }
  if (hat === 'cone') {
    add(g, new THREE.ConeGeometry(.085, .22, 32), mat.cone, [0, 1.85, -.01]);
    add(g, new THREE.CylinderGeometry(.043, .056, .035, 32), mat.white, [0, 1.855, -.01]);
    box(g, [.2, .016, .2], mat.cone, [0, 1.742, -.01], [0, 0, 0], .006);
  }
  if (hat === 'helmet' || hat === 'assaulthelmet') {
    dome(mat.head, hat === 'helmet' ? .5 : .46, -.3, hat === 'helmet' ? 1.2 : 1.15);
    strap();
    if (hat === 'assaulthelmet') {
      box(g, [.05, .04, .02], mat.pouch, [0, 1.75, .125], [-.35, 0, 0], .006);
      for (const x of [-.128, .128]) box(g, [.012, .035, .11], mat.pouch, [x, 1.66, -.01], [0, 0, 0], .005);
    } else ring(.124, .006, [0, 1.685, -.012], mat.pouch, [Math.PI / 2 - .3, 0, 0]).scale.set(1, 1.09, 1);
  }
  if (hat === 'boonie') {
    dome(mat.head, .42, -.2, 1.09);
    add(g, new THREE.CylinderGeometry(.165, .18, .012, 40), mat.head, [0, 1.7, -.012], [-.14, 0, 0]);
  }

  if (who.glasses === 'shades') { for (const x of [-.036, .036]) box(g, [.052, .03, .006], mat.lens, [x, 1.632, .118], [0, x * 4, 0], .008); box(g, [.02, .005, .005], mat.pouch, [0, 1.64, .122]); }
  if (who.glasses === 'aviators' || who.glasses === 'round') {
    const wire = who.glasses === 'aviators' ? mat.gold : mat.pouch;
    for (const x of [-.037, .037]) {
      ring(.024, .0026, [x, 1.63, .118], wire, [0, x * 4, 0]);
      if (who.glasses === 'aviators') add(g, new THREE.CircleGeometry(.023, 24), mat.amber, [x, 1.63, .118], [0, x * 4, 0]);
    }
    limb(g, [[-.013, 1.638, .12], [.013, 1.638, .12]], [.0022, .0022], wire);
  }
  if (who.glasses === 'goggles') { box(g, [.15, .048, .016], mat.amber, [0, 1.634, .116], [0, 0, 0], .014); ring(.112, .008, [0, 1.634, 0], mat.pouch).scale.set(1, 1.08, 1); }
  if (who.glasses !== 'none') for (const x of [-.072, .072]) limb(g, [[x, 1.636, .11], [x * 1.42, 1.632, .005]], [.0025, .0025], mat.pouch);
}

function legs(b, g, who, mat) {
  const female = who.sex === 'female', { add, box, limb, M } = b, w = female ? .9 : 1;
  const kind = who.bottom, style = CATEGORIES.bottom.options[kind].style;
  box(g, [.31 * w, .15, .21], mat.bottom, [0, .9, -.02], [0, 0, 0], .06);
  for (const x of [-.095, .095]) {
    const hip = [x * w, .9, -.02], knee = [x * 1.12, .5, -.005], ankle = [x * 1.2, .11, -.02];
    limb(g, [hip, knee, ankle], [.092 * w, .062, .047], kind === 'shorts' ? [mat.bottom, M.skin] : mat.bottom);
    if (kind === 'kneepads') box(g, [.1, .12, .05], mat.pouch, [x * 1.12, .5, .05], [0, 0, 0], .025);
    if (kind === 'cargo' || kind === 'fatigues') box(g, [.035, .15, .09], mat.bottom, [x * 1.9, .66, -.01], [0, 0, 0], .012);
    if (kind === 'pyjamas') for (let i = 1; i < 8; i++) add(g, new THREE.TorusGeometry(.082 - i * .005, .005, 8, 28), mat.white, [x * (1 + i * .025), .9 - i * .098, -.015], [Math.PI / 2, 0, 0]);
    const soft = style === 'casual' || style === 'quirky';
    box(g, [.11, soft ? .075 : .12, .2], soft ? mat.shoe : mat.boot, [x * 1.22, soft ? .06 : .085, .02], [0, 0, 0], .035);
    box(g, [.116, .025, .21], soft ? mat.white : mat.pouch, [x * 1.22, .014, .022], [0, 0, 0], .01);
  }
}

function body(b, g, who, mat) {
  const female = who.sex === 'female', { add, box, limb, M } = b;
  const w = female ? .86 : 1, top = who.top;
  const torso = add(g, new THREE.CylinderGeometry(.17, .14, .52, 32), M.cloth, [0, 1.19, -.02]);
  torso.scale.set(1.18 * w, 1, .72);
  const shoulders = add(g, new THREE.SphereGeometry(.17, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.cloth, [0, 1.45, -.02]);
  shoulders.scale.set(1.18 * w, .42, .72);
  const patch = () => box(g, [.06, .022, .006], mat.red, [-.075 * w, 1.335, .133], [0, 0, 0], .002);
  if (top === 'assault' || top === 'combat') {
    box(g, [.29 * w, top === 'assault' ? .32 : .29, .09], mat.vest, [0, 1.245, .085], [0, 0, 0], .035);
    for (const x of [-.095 * w, .095 * w]) box(g, [.05, .2, .05], mat.vest, [x, 1.42, .065], [-.45, 0, 0], .018);
    for (const x of [-.085, 0, .085]) box(g, [.07 * w, top === 'assault' ? .13 : .09, .045], mat.pouch, [x * w, 1.14, .145], [0, 0, 0], .014);
    if (top === 'assault') { box(g, [.05, .09, .04], mat.pouch, [.085 * w, 1.32, .14], [0, 0, 0], .01); limb(g, [[.085 * w, 1.36, .14], [.09 * w, 1.47, .12]], [.005, .004], mat.pouch); }
    patch();
  } else if (top === 'polo') {
    for (const x of [-.09 * w, .09 * w]) box(g, [.035, .42, .016], mat.pouch, [x, 1.27, .112], [0, 0, 0], .006);
    box(g, [.24 * w, .11, .06], mat.pouch, [0, 1.15, .115], [0, 0, 0], .018);
    for (const x of [-.035, .035]) box(g, [.05, .026, .02], M.cloth, [x, 1.462, .085], [-.3, 0, x * 8], .008);
    patch();
  } else if (top === 'hoodie') {
    add(g, new THREE.TorusGeometry(.09, .045, 14, 32), M.cloth, [0, 1.47, -.06], [1.15, 0, 0]);
    box(g, [.22 * w, .11, .03], M.cloth, [0, 1.09, .092], [0, 0, 0], .03);
    for (const x of [-.025, .025]) limb(g, [[x, 1.46, .1], [x * 1.3, 1.34, .128]], [.004, .006], mat.white);
  } else if (top === 'tracksuit') {
    box(g, [.008, .46, .006], mat.white, [0, 1.21, .108], [-.07, 0, 0], .002);
    add(g, new THREE.TorusGeometry(.06, .02, 10, 28), M.cloth, [0, 1.485, -.01], [Math.PI / 2, 0, 0]);
  } else if (top === 'hawaiian') {
    const spots = [[-.11, 1.4], [.09, 1.38], [-.05, 1.29], [.12, 1.24], [-.12, 1.17], [.02, 1.16], [.08, 1.07], [-.07, 1.03], [-.02, 1.42]];
    spots.forEach(([x, y], i) => { const o = add(g, new THREE.SphereGeometry(.022, 14, 10), i % 2 ? mat.yellow : mat.white, [x * w, y, .1 - Math.abs(x) * .14]); o.scale.z = .25; });
    for (const x of [-.04, .04]) box(g, [.06, .03, .02], M.cloth, [x, 1.458, .09], [-.3, 0, x * 8], .008);
  }
  box(g, [.33 * w, .05, .22], mat.pouch, [0, .96, -.01], [0, 0, 0], .02);
  limb(g, [[0, .96, -.02], [0, .88, -.02]], [.145 * w, .13 * w], mat.bottom);
  legs(b, g, who, mat);
  head(b, g, who, mat);
}

// Arms from the shoulders to wherever the gun's two grips ended up.
function arms(b, g, gun, info, who, mat) {
  const { limb, box, M } = b, w = who.sex === 'female' ? .86 : 1;
  const at = (x, y, z) => gun.localToWorld(new THREE.Vector3(x, y, z)).toArray();
  const trigger = at(0, -.12, .115), fore = at(0, info.gy - info.gr - .004, info.gz + .03);
  const short = CATEGORIES.top.options[who.top].short;
  for (const [side, hand, elbow] of [[-1, trigger, [-.34, 1.12, .02]], [1, fore, [.3, 1.08, .06]]]) {
    const shoulder = [side * .2 * w, 1.42, -.02];
    const wrist = hand.map((v, i) => v + (elbow[i] - v) * .2);
    if (short) {
      const sleeve = shoulder.map((v, i) => v + (elbow[i] - v) * .6);
      limb(g, [shoulder, sleeve], [.072 * w, .058], M.cloth);
      limb(g, [sleeve, elbow, wrist], [.052 * w, .048, .03], M.armSkin);
    } else limb(g, [shoulder, elbow, wrist], [.072 * w, .052, .032], M.cloth);
    if (who.top === 'tracksuit') limb(g, [shoulder, elbow, wrist].map(p => [p[0] + side * .045, p[1] + .02, p[2]]), [.012, .012, .008], mat.white);
    limb(g, [wrist, hand], [.033, .036], M.glove);
  }
  limb(g, [at(-.035, -.095, .1), at(-.002, -.08, .04)], [.016, .012], M.skin);
  for (let i = 0; i < 4; i++) limb(g, [at(-.035, info.gy - info.gr * .2, info.gz + .06 - i * .024), at(0, info.gy - info.gr - .012, info.gz + .055 - i * .024)], [.015, .012], M.skin);
}

// Returns { set(character, loadout), move(element, full), run(bool) }.
// In full view: drag to turn, pinch (or scroll) to zoom.
export function operatorStand() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const { scene, camera } = stage(renderer, 640, 760, 30);
  renderer.toneMappingExposure = 1.25;
  const red = new THREE.DirectionalLight(0xff3b30, 4);
  red.position.set(1.6, 1.8, -1.2);
  const front = new THREE.DirectionalLight(0xffffff, 1.1);
  front.position.set(.3, 1.8, 2);
  front.target.position.set(0, 1.3, 0);
  scene.add(red, front, front.target);
  let holder = null, raf = 0, full = false, yaw = 0, zoom = 1, pan = 0;
  const fingers = new Map();

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function zoomBy(k) { zoom = clamp(zoom * k, 1, 4.5); pan = clamp(pan, -1, 1); }
  canvas.addEventListener('pointerdown', e => {
    if (!full) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
  });
  canvas.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (other) {
      const apart = p => Math.hypot(p[0] - other[0], p[1] - other[1]);
      if (apart(was) > 10) zoomBy(apart([e.clientX, e.clientY]) / apart(was));
    } else {
      yaw += (e.clientX - was[0]) * .012;
      if (zoom > 1.05) pan = clamp(pan + (e.clientY - was[1]) * .004 / zoom, -1, 1);
    }
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => fingers.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { if (full) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); } }, { passive: false });

  function aim() {
    if (!full) { camera.position.set(0, 1.42, 1.95); camera.lookAt(0, 1.34, 0); return; }
    const near = 1 - 1 / zoom;   // zooming in heads for the face
    const y = clamp(.98 + near * .82 + pan, .15, 1.75);
    camera.position.set(0, y + .12 / zoom, 4.1 / zoom);
    camera.lookAt(0, y, 0);
  }
  function draw(t) {
    raf = requestAnimationFrame(draw);
    if (!holder) return;
    aim();
    holder.rotation.y = full ? yaw : Math.sin(t / 2300) * .22;
    holder.position.y = full ? 0 : Math.sin(t / 900) * .004;
    renderer.render(scene, camera);
  }

  return {
    canvas,
    set(characterIn, loadoutIn) {
      const who = cleanCharacter(characterIn), loadout = cleanLoadout(loadoutIn);
      if (holder) {
        scene.remove(holder);
        holder.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      }
      const M = materials(loadout, who), b = builder(M);
      const std = (color, roughness = .8, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
      const mat = {
        hair: std(HAIR_COLOURS[who.hair === 'bald' && who.beard === 'none' ? 'brown' : who.hairColour], .6),
        white: std(0xf2efe8, .35), iris: std(EYE_COLOURS[who.eyes], .2), pupil: std(0x0c0806, .2),
        lips: std(who.sex === 'female' ? 0xa8434c : 0x6e3b32, .5), scar: std(0x9a524a, .6), ink: std(0x274257, .6), paint: std(0x22301a, .9), bone: std(0xe8e4da, .9),
        stubble: std(0x2a1a10, 1, { transparent: true, opacity: .3, depthWrite: false }),
        head: fabric(who.headColour), bottom: fabric(who.bottomColour),
        yellow: std(0xffd93d, .4), cone: std(0xe8681a, .6), gold: std(0xd9b45a, .3, { metalness: .8 }),
        amber: std(0xc98a2a, .1, { transparent: true, opacity: .55 }), lens: std(0x101216, .08, { metalness: .4 }),
        shoe: std(0xb3261e, .7), boot: std(0x4a3b28, .85),
        red: std(0xb3261e), orange: std(0xff7a18, .4), vest: std(0x22252a, .85), pouch: std(0x17191d, .75),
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
      arms(b, holder, gun, info, who, mat);
      scene.add(holder);
    },
    move(element, wantFull = false) {
      if (full !== wantFull) { full = wantFull; yaw = pan = 0; zoom = 1; fingers.clear(); }
      canvas.style.touchAction = full ? 'none' : '';
      if (canvas.parentNode !== element) element.prepend(canvas);
    },
    run(on) {
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(draw);
    },
    dispose() { this.run(false); disposeAll(renderer, scene); canvas.remove(); },
  };
}
