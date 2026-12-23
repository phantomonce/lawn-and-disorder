// Draws the arms and gun from a 3D model, on the phone, for the chosen loadout and operator.
// Gun space: muzzle towards -Z, origin in the middle of the receiver.
import * as THREE from '../vendor/three/three.module.js';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { FINISHES, cleanLoadout } from './loadout.js';
import { SKINS, COLOURS, CATEGORIES, cleanCharacter } from './character.js';

// The view is 16:9. We also draw 200 rows below the screen, so the gun can be lifted during a reload;
// the top 360 rows are always empty and are cut off.
export const FRAME = { w: 1600, h: 900, crop: 360, below: 200 };
const OUT = FRAME.h - FRAME.crop + FRAME.below;

const SHAPES = {
  carbine: { rec: .3, guard: .3, guardR: .037, barrel: .2, barrelR: .014, mag: [6, .036, .066, .0022], stock: .09 },
  smg: { rec: .24, guard: .17, guardR: .034, barrel: .09, barrelR: .013, mag: [7, .03, .044, .0003], stock: .07 },
  marksman: { rec: .32, guard: .34, guardR: .033, barrel: .34, barrelR: .016, mag: [4, .038, .072, .001], stock: .13 },
  shotgun: { rec: .28, guard: .24, guardR: .04, barrel: .34, barrelR: .022, mag: [5, .046, .072, .0012], stock: .1, pump: true },
};

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  let s = 7;
  draw(c.getContext('2d'), () => (s = s * 16807 % 2147483647) / 2147483647, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const grain = (repeat, lo, hi) => {
  const t = canvasTexture(128, (x, rnd, n) => {
    const d = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = lo + rnd() * (hi - lo); d.data.set([v, v, v, 255], i * 4); }
    x.putImageData(d, 0, 0);
  });
  t.repeat.set(repeat, repeat);
  return t;
};
// Fabric in a plain colour, or printed with camo.
export function fabric(key) {
  const { base, spots } = COLOURS[key];
  const weave = { roughness: .95, bumpMap: grain(14, 40, 220), bumpScale: 3 };
  if (!spots) return new THREE.MeshStandardMaterial({ color: new THREE.Color(base), ...weave });
  const t = canvasTexture(256, (x, rnd) => {
    x.fillStyle = base; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 110; i++) {
      x.fillStyle = spots[i % spots.length];
      x.beginPath();
      const cx = rnd() * 256, cy = rnd() * 256;
      for (let k = 0; k < 9; k++) x.lineTo(cx + Math.cos(k / 9 * 6.283) * (5 + rnd() * 18), cy + Math.sin(k / 9 * 6.283) * (3 + rnd() * 11));
      x.fill();
    }
  });
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, ...weave });
}

// Bare skin with inked bands, for the arm sleeve tattoo.
function inked(skin) {
  const t = canvasTexture(128, (x, rnd) => {
    x.fillStyle = skin; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(30, 55, 72, .8)'; x.lineWidth = 5;
    for (let i = 0; i < 46; i++) {
      x.beginPath();
      x.arc(rnd() * 128, rnd() * 128, 4 + rnd() * 12, rnd() * 6, rnd() * 6 + 4);
      x.stroke();
    }
  });
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: .68, envMapIntensity: .5 });
}

export function materials(loadout, who) {
  const skin = SKINS[who.skin];
  const std = o => new THREE.MeshStandardMaterial(o);
  const finish = FINISHES[loadout.finish][1];
  const M = {
    body: std({ color: finish, metalness: .7, roughness: .4, roughnessMap: grain(3, 150, 255) }),
    furniture: std({ color: loadout.finish === 'black' ? 0x6f6047 : 0x26282b, metalness: .2, roughness: .65 }),
    dark: std({ color: 0x17191c, metalness: .75, roughness: .45 }),
    poly: std({ color: 0x24262a, metalness: .15, roughness: .7, bumpMap: grain(8, 90, 180), bumpScale: 1 }),
    skin: std({ color: new THREE.Color(skin), roughness: .68, bumpMap: grain(6, 100, 160), bumpScale: .6, envMapIntensity: .5 }),
    nail: std({ color: new THREE.Color(skin).offsetHSL(0, .05, .1), roughness: .3 }),
    glove: std({ color: 0x55493a, roughness: .85, bumpMap: grain(10, 60, 200), bumpScale: 2.5 }),
    guard: std({ color: 0x17181a, roughness: .5, metalness: .2 }),
    cloth: fabric(who.topColour),
    lens: new THREE.MeshPhysicalMaterial({ color: 0x88aacc, transparent: true, opacity: .2, roughness: .05 }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  };
  M.armSkin = who.tattoo === 'sleeve' ? inked(skin) : M.skin;
  // A short sleeve leaves the forearm bare.
  M.forearm = CATEGORIES.top.options[who.top].short ? M.armSkin : M.cloth;
  return M;
}

export function builder(M) {
  const add = (group, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos); m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const box = (g, size, mat, pos, rot, r = .006) => add(g, new RoundedBoxGeometry(...size, 3, Math.min(r, ...size.map(v => v / 2.2))), mat, pos, rot);
  const tube = (g, r1, r2, len, mat, pos, seg = 32) => add(g, new THREE.CylinderGeometry(r1, r2, len, seg), mat, pos, [Math.PI / 2, 0, 0]);
  // A limb through several points, with rounded joints. mats[i] colours segment i.
  const limb = (group, pts, radii, mats) => {
    const v = pts.map(p => new THREE.Vector3(...p));
    const mat = i => Array.isArray(mats) ? mats[Math.min(i, mats.length - 1)] : mats;
    v.forEach((p, i) => add(group, new THREE.SphereGeometry(radii[i], 24, 18), mat(Math.max(0, i - 1)), pts[i]));
    for (let i = 0; i < v.length - 1; i++) {
      const d = v[i + 1].clone().sub(v[i]), len = d.length();
      const m = add(group, new THREE.CylinderGeometry(radii[i + 1], radii[i], len, 24, 1, true), mat(i), v[i].clone().add(v[i + 1]).multiplyScalar(.5).toArray());
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    }
  };
  return { add, box, tube, limb, M };
}

export function buildGun(b, g, loadout) {
  const { box, tube, add, M } = b, s = SHAPES[loadout.gun];
  const front = -s.rec / 2, end = front - s.guard - s.barrel;
  box(g, [.062, .07, s.rec], M.body, [0, 0, 0]);
  box(g, [.058, .05, s.rec * .68], M.poly, [0, -.052, .03]);
  box(g, [.064, .022, .09], M.dark, [0, .002, -.02]);
  tube(g, .006, .006, .03, M.body, [.034, .004, .06]);
  // Side details: ejection port, takedown pins, magazine release, sling loop, charging handle.
  box(g, [.004, .024, .07], M.dark, [-.032, .006, -.01], [0, 0, 0], .002);
  box(g, [.005, .006, .066], M.body, [-.033, .022, -.01], [0, 0, 0], .002);
  for (const z of [-s.rec / 2 + .025, s.rec / 2 - .035]) add(g, new THREE.CylinderGeometry(.006, .006, .066, 14), M.dark, [0, -.038, z], [0, 0, Math.PI / 2]);
  box(g, [.008, .016, .016], M.body, [-.031, -.042, .016], [0, 0, 0], .003);
  add(g, new THREE.TorusGeometry(.012, .003, 8, 20), M.body, [-.034, -.02, s.rec / 2 - .012], [0, Math.PI / 2, 0]);
  box(g, [.07, .012, .022], M.dark, [0, .03, s.rec / 2 - .008], [0, 0, 0], .004);
  const gz = front - s.guard / 2;
  const hold = front - s.guard * .62;   // where the support hand goes: well forward, clear of the receiver
  if (s.pump) {
    tube(g, .02, .02, s.guard + s.barrel - .06, M.dark, [0, -.042, front - (s.guard + s.barrel - .06) / 2]);
    tube(g, s.guardR, s.guardR, s.guard * .7, M.furniture, [0, -.028, gz], 24);
    for (let i = 0; i < 7; i++) tube(g, s.guardR + .003, s.guardR + .003, .008, M.dark, [0, -.028, gz - .06 + i * .02], 24);
    tube(g, s.barrelR, s.barrelR, s.guard + s.barrel, M.body, [0, .004, front - (s.guard + s.barrel) / 2]);
  } else {
    tube(g, s.guardR, s.guardR, s.guard, M.furniture, [0, -.004, gz], 8);
    for (let z = front - .02; z > front - s.guard + .01; z -= .033) {
      box(g, [.036, .01, .016], M.dark, [0, s.guardR, z], [0, 0, 0], .002);
      box(g, [.008, .012, .018], M.dark, [-s.guardR, -.004, z], [0, 0, 0], .002);
      box(g, [.006, .009, .022], M.dark, [-s.guardR * .72, -.004 - s.guardR * .72, z], [0, 0, -Math.PI / 4], .002);
    }
    tube(g, s.barrelR, s.barrelR, s.barrel, M.body, [0, -.004, front - s.guard - s.barrel / 2]);
  }
  for (let z = s.rec / 2 - .03; z > front; z -= .033) box(g, [.038, .01, .018], M.dark, [0, .041, z], [0, 0, 0], .002);

  // Muzzle device.
  const my = s.pump ? .004 : -.004, r = s.barrelR;
  if (loadout.muzzle === 'brake') {
    tube(g, r + .008, r + .008, .07, M.dark, [0, my, end - .02]);
    for (let i = 0; i < 3; i++) tube(g, r + .0095, r + .0095, .007, M.body, [0, my, end - i * .02]);
  } else if (loadout.muzzle === 'compensator') {
    box(g, [r * 2 + .022, r * 2 + .018, .065], M.dark, [0, my, end - .02], [0, 0, 0], .008);
    for (let i = 0; i < 2; i++) box(g, [.008, r * 2 + .022, .012], M.poly, [0, my, end - .005 - i * .025]);
  } else {
    tube(g, r + .003, r + .009, .06, M.dark, [0, my, end - .015], 24);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; box(g, [.006, .006, .05], M.body, [Math.cos(a) * (r + .008), my + Math.sin(a) * (r + .008), end - .02]); }
  }

  // Sights.
  const front2 = front - s.guard + .04;
  if (loadout.optic === 'irons') {
    box(g, [.008, .05, .014], M.dark, [0, .066, front2]); box(g, [.03, .014, .024], M.dark, [0, .044, front2]);
    for (const x of [-.016, .016]) box(g, [.008, .032, .012], M.dark, [x, .064, .08]);
    box(g, [.042, .016, .02], M.dark, [0, .046, .08]);
  } else if (loadout.optic === 'scope') {
    for (const z of [-.04, .05]) box(g, [.022, .04, .022], M.dark, [0, .06, z]);
    tube(g, .028, .028, .18, M.body, [0, .095, .0]);
    tube(g, .038, .03, .05, M.dark, [0, .095, -.11]); tube(g, .032, .036, .04, M.dark, [0, .095, .1]);
    add(g, new THREE.CircleGeometry(.029, 32), M.lens, [0, .095, .121]);
    tube(g, .012, .012, .02, M.dark, [0, .128, 0]).rotation.set(0, 0, 0);
  } else {
    const holo = loadout.optic === 'holo', w = holo ? .066 : .054, top = holo ? .112 : .114;
    box(g, [.05, .018, holo ? .1 : .08], M.dark, [0, .056, .03]);
    for (const x of [-w / 2, w / 2]) box(g, [.008, .05, holo ? .07 : .04], M.dark, [x, .087, .02]);
    box(g, [w + .008, holo ? .012 : .008, holo ? .07 : .04], M.dark, [0, top, .02]);
    add(g, new THREE.PlaneGeometry(w - .008, .046), M.lens, [0, .087, 0]);
    add(g, new THREE.SphereGeometry(.0026, 12, 8), M.dot, [0, .087, .001]);
    if (holo) add(g, new THREE.TorusGeometry(.012, .0009, 8, 32), M.dot, [0, .087, .001]);
  }

  // Pistol grip, trigger guard, stock.
  box(g, [.044, .12, .058], M.poly, [0, -.13, .12], [-.32, 0, 0], .014);
  add(g, new THREE.TorusGeometry(.03, .004, 8, 24, Math.PI), M.dark, [0, -.078, .06], [0, Math.PI / 2, Math.PI]);
  box(g, [.042, .046, .028], M.poly, [0, -.014, s.rec / 2 + .006], [0, 0, 0], .012);

  // Fore grip.
  const low = -.028 - s.guardR;
  if (loadout.grip === 'vertical') {
    b.tube(g, .017, .019, .09, M.poly, [0, low - .035, gz + .02]).rotation.set(0, 0, 0);
  } else if (loadout.grip === 'angled') {
    box(g, [.034, .028, .12], M.poly, [0, low + .006, gz + .02], [-.28, 0, 0], .01);
  }
  return { gz: hold, gr: s.guardR, gy: s.pump ? -.028 : -.004, end, my };
}

const magCentre = loadout => {
  const [n] = SHAPES[loadout.gun].mag;
  return [0, -.085 - (n + (loadout.mag === 'extended' ? 3 : 0) - 1) * .014, -.06];
};

export function buildMag(b, g, loadout) {
  if (SHAPES[loadout.gun].pump) return shellParts(b, g, loadout);
  const [n, w, d, curve] = SHAPES[loadout.gun].mag;
  const count = n + (loadout.mag === 'extended' ? 3 : 0);
  for (let i = 0; i < count; i++) b.box(g, [w, .034, d], b.M.body, [0, -.085 - i * .028, -.045 - i * i * curve], [curve * 18 + i * curve * 27, 0, 0]);
  const last = count - 1;
  b.box(g, [w + .006, .012, d + .008], b.M.poly, [0, -.098 - last * .028, -.045 - last * last * curve], [curve * 18 + last * curve * 27, 0, 0]);
  if (loadout.mag === 'quick') b.box(g, [.008, .06, .03], b.M.furniture, [0, -.13 - last * .028, -.045 - last * last * curve], [.3, 0, 0], .003);
}

// A pump shotgun has no box magazine: it feeds from the tube under the barrel.
function shellParts(b, g, loadout) {
  const s = SHAPES[loadout.gun], front = -s.rec / 2;
  if (loadout.mag === 'extended') b.tube(g, .023, .023, .12, b.M.body, [0, -.042, front - s.guard - s.barrel + .1]);
  if (loadout.mag === 'quick') {
    // Spare shells held on the side of the receiver.
    for (let i = 0; i < 4; i++) {
      b.box(g, [.014, .044, .019], b.M.furniture, [-.04, -.004, .09 - i * .03], [0, 0, 0], .006);
      b.box(g, [.015, .01, .02], b.M.dark, [-.04, -.03, .09 - i * .03], [0, 0, 0], .002);
    }
  }
}

function rightHand(b, g) {
  const { limb, box, M } = b;
  limb(g, [[.34, -.34, .16], [.17, -.2, .2], [.082, -.166, .192]], [.075, .052, .037], [M.cloth, M.forearm]);
  limb(g, [[.085, -.172, .2], [.056, -.145, .155]], [.039, .033], M.glove);
  box(g, [.032, .092, .066], M.glove, [.034, -.118, .12], [-.32, 0, -.12], .016);
  // Trigger finger, then three round the grip: gloved at the root, bare beyond.
  limb(g, [[.042, -.084, .1], [.028, -.07, .048], [.002, -.074, .032]], [.0155, .0138, .0116], M.glove);
  for (let i = 0; i < 3; i++) {
    const y = -.112 - i * .029, z = .098 + i * .01;
    limb(g, [[.038, y + .008, z], [.022, y, z - .042], [-.022, y - .004, z - .036], [-.03, y - .004, z - .002]], [.0168, .0155, .0136, .0116], M.glove);
    box(g, [.012, .02, .022], M.guard, [.05, y + .006, z - .02], [0, .5, 0], .005);   // knuckle guard
  }
  limb(g, [[.092, -.175, .206], [.07, -.157, .175]], [.044, .042], M.guard);   // wrist strap
  limb(g, [[.048, -.1, .15], [.002, -.07, .15], [-.034, -.084, .102]], [.022, .017, .013], M.glove);
}

// The arm that reaches the left hand, coming from the lower left.
function leftArm(b, g, wrist) {
  const [x, y, z] = wrist;
  b.limb(g, [[x - .62, y - .3, z + .2], [x - .24, y - .14, z + .07], [x - .07, y - .052, z + .03]], [.085, .05, .035], [b.M.cloth, b.M.forearm]);
  b.limb(g, [[x - .072, y - .054, z + .031], [x, y, z]], [.037, .029], b.M.glove);
  b.limb(g, [[x - .082, y - .058, z + .034], [x - .05, y - .038, z + .022]], [.04, .037], b.M.guard);
}

// Palm cupped under the fore-end, thumb along the near side. The four fingers are round
// the far side, where the gun hides them, so they are not modelled at all.
function guardHand(b, g, { gz, gr, gy }) {
  const { limb, M } = b;
  const under = gy - gr - .008, side = -gr - .008;
  leftArm(b, g, [side - .012, under - .022, gz + .06]);
  limb(g, [[side - .012, under - .022, gz + .06], [-gr * .5, under - .008, gz + .018], [gr * .35, under - .002, gz - .004]], [.029, .025, .019], M.glove);
  limb(g, [[side - .008, under - .012, gz + .052], [side - .006, gy - .012, gz + .022], [side + .001, gy + .006, gz - .018], [side + .006, gy + .014, gz - .05]],
    [.022, .0172, .0148, .0122], M.glove);
  limb(g, [[side - .014, gy - .014, gz + .026], [side - .009, gy + .002, gz - .01]], [.01, .009], M.guard);
}

// Wrapped round the magazine, for carrying it during a reload.
function magHand(b, g, loadout) {
  const { limb, box, M } = b, [, w] = SHAPES[loadout.gun].mag, [, y, z] = magCentre(loadout);
  const x = w / 2 + .008;
  leftArm(b, g, [-x - .012, y - .02, z + .055]);
  box(g, [.026, .08, .07], M.glove, [-x - .006, y, z + .012], [0, 0, 0], .012);
  for (let i = 0; i < 4; i++) {
    const fy = y + .03 - i * .022;
    limb(g, [[-x - .006, fy, z - .018], [-x + .012, fy, z - .05], [x, fy, z - .046], [x + .008, fy, z - .014]], [.013, .0125, .0115, .0102], M.glove);
  }
  limb(g, [[-x, y + .03, z + .036], [-.006, y + .036, z + .05], [x, y + .036, z + .03]], [.017, .0145, .012], M.glove);
}

export function stage(renderer, w, h, fov) {
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, w / h, .02, 20);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .5;
  pmrem.dispose();
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.set(-1.2, 1.6, .4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .1, far: 6 });
  sun.shadow.bias = -.0005;
  const rim = new THREE.DirectionalLight(0xbfd6ff, 1.2);
  rim.position.set(1.5, .3, -1.5);
  scene.add(sun, rim, new THREE.HemisphereLight(0xfff4ea, 0x54483a, .9));
  return { scene, camera };
}

export function disposeAll(renderer, scene) {
  scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  renderer.dispose();
  renderer.forceContextLoss();
}

// Height of each sight line above the middle of the receiver.
const SIGHT = { irons: .092, reddot: .087, holo: .087 };

// Returns canvases { body, mag, left, leftfree, leftmag, aim } and where the muzzle is, as fractions of them.
// The hands are separate layers, so what they hold has to hide the parts of them behind it:
// "left" is cut out by the gun, "leftmag" by the magazine, "leftfree" is the whole hand while it moves.
export function renderViewmodel(loadoutIn, operatorIn) {
  const loadout = cleanLoadout(loadoutIn), operator = cleanCharacter(operatorIn);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const { scene, camera } = stage(renderer, FRAME.w, FRAME.h + FRAME.below, 48);
  camera.setViewOffset(FRAME.w, FRAME.h, 0, 0, FRAME.w, FRAME.h + FRAME.below);
  const b = builder(materials(loadout, operator));
  const groups = { mag: new THREE.Group(), body: new THREE.Group(), left: new THREE.Group(), leftmag: new THREE.Group() };
  // No fore grip in this view: the hand has one good hold, on the bare fore-end.
  const info = buildGun(b, groups.body, { ...loadout, grip: 'none' });
  buildMag(b, groups.mag, loadout);
  rightHand(b, groups.body);
  guardHand(b, groups.left, info);
  if (!SHAPES[loadout.gun].pump) magHand(b, groups.leftmag, loadout);

  const rig = new THREE.Group();
  rig.add(...Object.values(groups));
  const at = new THREE.Vector3(.22, -.15, -.72), aim = new THREE.Vector3(-.05, -.01, -1.75);
  rig.position.copy(at);
  rig.lookAt(at.clone().multiplyScalar(2).sub(aim));   // lookAt turns +Z, so give it the point opposite the aim
  rig.rotateZ(.12);
  scene.add(rig);

  const out = {};
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false });   // writes depth only
  const layers = { mag: ['mag'], body: ['body'], left: ['left', 'body'], leftfree: ['left'], leftmag: ['leftmag', 'mag'] };
  for (const [name, [shown, holds]] of Object.entries(layers)) {
    for (const [other, group] of Object.entries(groups)) group.visible = other === shown || other === holds;
    const swapped = [];
    groups[holds]?.traverse(o => {
      if (!o.isMesh) return;
      swapped.push([o, o.material]);
      o.material = hidden;
      o.renderOrder = -1;
    });
    renderer.render(scene, camera);
    for (const [mesh, material] of swapped) { mesh.material = material; mesh.renderOrder = 0; }
    const c = document.createElement('canvas');
    c.width = FRAME.w;
    c.height = OUT;
    c.getContext('2d').drawImage(renderer.domElement, 0, -FRAME.crop);
    out[name] = c;
  }
  hidden.dispose();
  const layerOf = () => {
    const c = document.createElement('canvas');
    c.width = FRAME.w;
    c.height = OUT;
    c.getContext('2d').drawImage(renderer.domElement, 0, -FRAME.crop);
    return c;
  };
  const toLayer = p => ({ x: (p.x + 1) / 2, y: ((1 - p.y) / 2 * (FRAME.h + FRAME.below) - FRAME.crop) / OUT });
  rig.updateMatrixWorld();
  const p = groups.body.localToWorld(new THREE.Vector3(0, info.my, info.end - .06)).project(camera);
  const onScreen = (x, y, z) => {
    const q = groups.body.localToWorld(new THREE.Vector3(x, y, z)).project(camera);
    return { x: (q.x + 1) / 2, y: ((1 - q.y) / 2 * (FRAME.h + FRAME.below) - FRAME.crop) / OUT };
  };
  out.muzzle = { x: (p.x + 1) / 2, y: ((1 - p.y) / 2 * (FRAME.h + FRAME.below) - FRAME.crop) / OUT };
  // Where shells go in, and where the support hand rests, for the loading animation.
  out.port = onScreen(0, -.075, -.03);
  out.hold = onScreen(0, info.gy, info.gz);
  // Aiming: the gun square behind the camera's centre line, so its sight sits on the crosshair.
  // A scope fills the view instead, so there is nothing to draw for it.
  if (loadout.optic !== 'scope') {
    rig.position.set(0, -SIGHT[loadout.optic], -.42);
    rig.rotation.set(0, 0, 0);
    for (const [name, group] of Object.entries(groups)) group.visible = name !== 'leftmag';
    renderer.render(scene, camera);
    out.aim = layerOf();
    rig.updateMatrixWorld();
    out.aimMuzzle = toLayer(groups.body.localToWorld(new THREE.Vector3(0, info.my, info.end - .06)).project(camera));
  }
  disposeAll(renderer, scene);
  return out;
}

// A slowly turning side view of the gun for the loadout screen. Returns { set(loadout), stop() }.
export function gunTurntable(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const { scene, camera } = stage(renderer, 900, 420, 26);
  renderer.toneMappingExposure = 2.1;
  camera.position.set(0, .05, 1.18);
  camera.lookAt(0, -.04, 0);
  let holder = null, raf = 0, done = false;
  const spin = t => {
    raf = requestAnimationFrame(spin);
    if (!holder) return;
    holder.rotation.y = Math.PI / 2 + Math.sin(t / 1600) * .55;
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(spin);
  return {
    set(loadoutIn) {
      if (done) return;
      const loadout = cleanLoadout(loadoutIn);
      if (holder) scene.remove(holder);
      const b = builder(materials(loadout, cleanCharacter()));
      const gun = new THREE.Group();
      const info = buildGun(b, gun, loadout);
      buildMag(b, gun, loadout);
      gun.position.z = -(info.end + .2) / 2;
      holder = new THREE.Group();
      holder.add(gun);
      scene.add(holder);
    },
    stop() { done = true; cancelAnimationFrame(raf); disposeAll(renderer, scene); },
  };
}
