// Shared stage: renderer, film look (soft shadows, reflections, depth of field, glow), sets, characters, faces, captions.
// A shot module (web/shots/<name>.js) exports duration, setup(ctx) and update(t, ctx); the recorder calls window.renderAt(t).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = roomEnv;
scene.environmentIntensity = 0.3;
const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 600);

function sky(top, horizon) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, top); grd.addColorStop(1, horizon);
  g.fillStyle = grd; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const hemi = new THREE.HemisphereLight('#cfe8ff', '#6a8a4a', 1.1);
const sun = new THREE.DirectionalLight('#ffe2b0', 3.0);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
scene.add(hemi, sun, sun.target);

const LOOKS = {
  golden: { top: '#86b8ea', horizon: '#ffd97a', fog: '#f5d78e', sunColor: '#ffd08a', sun: 4.6, sunDir: [-0.6, 0.55, 0.58], hemi: 0.85 },
  day: { top: '#5aa6ee', horizon: '#cfe9ff', fog: '#cfe9ff', sunColor: '#fff4e0', sun: 2.8, sunDir: [-0.4, 0.8, 0.45], hemi: 1.2 },
  night: { top: '#070b24', horizon: '#1b2450', fog: '#10163a', sunColor: '#7f9cff', sun: 0.35, sunDir: [0.3, 0.8, 0.5], hemi: 0.08, envK: 0.03 },
};
let curLook = '';
// soft clouds far away (hidden at night)
const clouds = new THREE.Group(); scene.add(clouds);
{
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = 50 + Math.random() * 156, y = 70 + Math.random() * 25, r = 22 + Math.random() * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 128);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, opacity: 0.85, transparent: true }));
    const a = i / 12 * Math.PI * 2 + Math.random() * 0.4, d = 380 + Math.random() * 120;
    sp.position.set(Math.cos(a) * d, 70 + Math.random() * 60, Math.sin(a) * d); sp.scale.set(180, 90, 1); clouds.add(sp);
  }
}
// look(name): switch lighting; cheap to call every frame (only changes when the name changes)
function look(name) {
  if (name === curLook) return;
  curLook = name;
  const L = LOOKS[name];
  L.sky ??= sky(L.top, L.horizon);
  scene.background = L.sky;
  scene.fog = new THREE.Fog(L.fog, 90, 420);
  sun.color.set(L.sunColor); sun.intensity = L.sun; hemi.intensity = L.hemi;
  ctx.sunDir = new THREE.Vector3(...L.sunDir).normalize();
  // daylight: real sky light (blue from above, warm from the sun) instead of the grey studio box
  if (L.sun > 1) {
    if (!L.env) {
      const sk = new Sky(); sk.scale.setScalar(100);
      Object.assign(sk.material.uniforms, { turbidity: { value: 4 }, rayleigh: { value: name === 'golden' ? 2.5 : 1.2 } });
      sk.material.uniforms.sunPosition.value.copy(ctx.sunDir);
      const sc = new THREE.Scene(); sc.add(sk);
      L.env = pmrem.fromScene(sc).texture;
    }
    scene.environment = L.env; scene.environmentIntensity = 0.55;
  } else { scene.environment = roomEnv; scene.environmentIntensity = L.envK ?? 0.3; }
  clouds.visible = L.sun > 1;
}
// keep the shadow box centred on what the camera looks at
function aimSun(target) {
  sun.target.position.copy(target);
  sun.position.copy(target).addScaledVector(ctx.sunDir, 80);
}

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// soft contact shadows in corners and where things meet the ground
const ao = new GTAOPass(scene, camera, W, H);
ao.updateGtaoMaterial({ radius: 2.5, distanceExponent: 1, thickness: 2, scale: 1.2 });
ao.blendIntensity = 0.9;
composer.addPass(ao);
const bokeh = new BokehPass(scene, camera, { focus: 20, aperture: 0.0, maxblur: 0.025 });
composer.addPass(bokeh);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.5, 0.92));
composer.addPass(new OutputPass());
// focus: distance from the camera that is sharp; blur: 0 = all sharp, 1 = close-up blur
function dof(focus, blur) { bokeh.uniforms.focus.value = focus; bokeh.uniforms.aperture.value = blur * 0.025; }

const loader = new GLTFLoader();
const setBoxes = []; // static set pieces, for the clipping check
// a mesh's own box, without its children
const ownBox = o => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); };
// ---- Surface detail for sets: small canvas textures, mapped by material colour in world units ----
function tex(draw, px = 256) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, px, px); draw(g, px);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const speck = (g, px, n, size, lo, hi) => { for (let i = 0; i < n; i++) { const v = lo + rnd() * (hi - lo) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * px, rnd() * px, size, size); } };
const T = {
  grass: tex((g, p) => { speck(g, p, 3000, 2, 200, 255); g.lineWidth = 2; for (let i = 0; i < 900; i++) { const x = rnd() * p, y = rnd() * p, v = 190 + rnd() * 65 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 4 - 2, y - 6 - rnd() * 6); g.stroke(); } }),
  asphalt: tex((g, p) => speck(g, p, 9000, 2, 170, 255)),
  slabs: tex((g, p) => { speck(g, p, 2500, 2, 215, 255); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, p, 5); g.fillRect(0, 0, 5, p); }),
  siding: tex((g, p) => { for (let i = 0; i < 8; i++) { const y = i * p / 8; const grd = g.createLinearGradient(0, y, 0, y + p / 8); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.85, '#e6e6e6'); grd.addColorStop(1, '#9e9e9e'); g.fillStyle = grd; g.fillRect(0, y, p, p / 8); } }),
  shingles: tex((g, p) => { const r = p / 8; for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) { const v = 175 + rnd() * 80 | 0; g.fillStyle = `rgb(${v},${v},${v})`; const x = j * r - (i % 2) * r / 2; g.fillRect(x + 1, i * r + 1, r - 2, r - 3); } }),
  planks: tex((g, p) => { for (let row = 0; row < 8; row++) { let x = -(row * 97 % 300);
    while (x < p) { const w = 220 + (x * 7 + row * 13) % 160, v = 200 + (x * 3 + row * 29 + 999) % 55;
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, row * 64, w, 64); g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 2;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x, row * 64 + 8 + k * 9); g.bezierCurveTo(x + w / 3, row * 64 + 4 + k * 10, x + w * 0.6, row * 64 + 14 + k * 8, x + w, row * 64 + 8 + k * 9); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, row * 64, 3, 64); x += w; }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, row * 64, p, 3); } }, 512),
  wallpaper: tex((g, p) => { g.fillStyle = '#f2f2f2'; for (let i = 0; i < 4; i++) g.fillRect(i * p / 4, 0, p / 8, p);
    g.fillStyle = 'rgba(0,0,0,0.06)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(i * p / 4 + p / 16 + p / 8, j * p / 4 + p / 8, 6, 0, 7); g.fill(); } }),
  wood: tex((g, p) => { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const y = rnd() * p; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(p / 3, y + rnd() * 10 - 5, p * 0.6, y + rnd() * 10 - 5, p, y); g.stroke(); } }),
  leaves: tex((g, p) => { for (let i = 0; i < 700; i++) { const v = 170 + rnd() * 85 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(rnd() * p, rnd() * p, 6, 3.5, rnd() * 3, 0, 7); g.fill(); } }),
};
// clothing patterns: a material named like "pants~jeans" in Blender gets this texture
const twill = (g, p) => { speck(g, p, 6000, 2, 185, 255); g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 2; for (let i = -p; i < p; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + p, p); g.stroke(); } };
const strands = tex((g, p) => { for (let i = 0; i < 260; i++) { const x = rnd() * p, v = 150 + rnd() * 105 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.9)`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd() * 8 - 4, p / 3, x + rnd() * 8 - 4, p * 0.66, x, p); g.stroke(); } });
strands.repeat.set(6, 1);
const cloth = (g, p) => { speck(g, p, 9000, 1, 215, 255); g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 1;
  for (let i = 0; i < p; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, p); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(p, i); g.stroke(); }
};   // fine woven fabric
const PATTERN = {
  strands: [strands, 0],   // hair: uses the model's own UVs (strands run top to bottom)
  cloth: [tex(cloth), 1.0],
  jeans: [tex(twill), 0.8],
  stripes: [tex((g, p) => { g.fillStyle = '#4a4a4a'; for (let i = 0; i < 4; i++) g.fillRect(0, i * p / 4, p, p / 8); }), 0.9],
  plaid: [tex((g, p) => { g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(0, p * 0.15, p, p * 0.3); g.fillRect(p * 0.15, 0, p * 0.3, p);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, p * 0.7, p, 6); g.fillRect(p * 0.7, 0, 6, p); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(0, p * 0.85, p, 3); g.fillRect(p * 0.85, 0, 3, p); }), 0.9],
};
// material colour -> [texture, world units per tile, rotate 90°]
const DETAIL = {
  '#62b04a': [T.grass, 4], '#3c3d44': [T.asphalt, 5], '#bdb8ae': [T.slabs, 2.5], '#bdbdbd': [T.asphalt, 3],
  '#f3e6c8': [T.siding, 3], '#a8c8e8': [T.siding, 3], '#c9604a': [T.siding, 3], '#b7d0a6': [T.siding, 3],
  '#f0c7a0': [T.siding, 3], '#e8e8e8': [T.siding, 3], '#d9b3d9': [T.siding, 3],
  '#5a5f6b': [T.shingles, 2.5, 1], '#8a4b3a': [T.shingles, 2.5, 1], '#3f4a5a': [T.shingles, 2.5, 1], '#6b5a4a': [T.shingles, 2.5, 1],
  '#4f9a3a': [T.leaves, 2], '#5aab3f': [T.leaves, 2], '#468c34': [T.leaves, 2], '#3f8a35': [T.leaves, 1.5], '#4a9a3c': [T.leaves, 1.5],
  '#9a4a3a': [T.slabs, 0.8],
  '#63b347': [T.leaves, 2], '#2f6b3a': [T.leaves, 1.5], '#356f3c': [T.leaves, 1.5],
  '#3f6fb0': [PATTERN.cloth[0], 0.6], '#5584c4': [PATTERN.cloth[0], 0.6], '#cfcac0': [T.slabs, 2],
  '#a06c44': [T.planks, 8], '#c9df6e': [T.wallpaper, 3], '#8a5a35': [T.wood, 2], '#7a4a2a': [T.wood, 2], '#6b4428': [T.wood, 2],
};
// box-projected UVs from world position, so every surface tiles at the same real size
function detail(o, d = DETAIL[o.material.name.slice(0, 7)]) {
  if (!d) return;
  const [map, size, rot] = d, pos = o.geometry.attributes.position, nor = o.geometry.attributes.normal;
  const nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), p = new THREE.Vector3(), n = new THREE.Vector3();
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(nor, i).applyMatrix3(nm);
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    let [u, v] = ay >= ax && ay >= az ? [p.x, p.z] : ax >= az ? [p.z, p.y] : [p.x, p.y];
    if (rot) [u, v] = [v, u];
    uv[i * 2] = u / size; uv[i * 2 + 1] = v / size;
  }
  o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  o.material.map = map; o.material.needsUpdate = true;
}

async function load(url, { scale = 1, set = false, pos = [0, 0, 0] } = {}) {
  const g = (await loader.loadAsync(url)).scene;
  g.scale.setScalar(scale); g.position.set(...pos);
  g.traverse(o => { if (o.isMesh) { o.castShadow = !/^(Wall|Ceiling|Crown|Wainscot|Rail|Panel)/.test(o.name); o.receiveShadow = true; } }); // the sun reaches inside rooms
  scene.add(g);
  if (set) {
    g.updateMatrixWorld(true);
    g.traverse(o => {
      if (/^MovingCar/.test(o.name)) { o.userData.z0 = o.position.z; movers.push(o); }
      if (/^Leaf/.test(o.name)) leaves.push(o);
      let moving = false; for (let p = o; p; p = p.parent) if (/^MovingCar/.test(p.name)) moving = true;
      if (o.isMesh) { if (!moving) setBoxes.push(ownBox(o)); detail(o); }
    });
  }
  return g;
}

// ---- Faces: drawn on a canvas, wrapped round the front of the cylinder head ----
// Each expression is a set of numbers, so changes blend smoothly instead of popping.
const FW = 600, FH = 430; // canvas matches the face area's real proportions
// Expressions are numbers, so changes blend smoothly. Unlisted values use DEF.
const K = ['open', 'size', 'tilt', 'brow', 'curve', 'mouth', 'tear', 'blush', 'look', 'squint'];
const DEF = { open: 1, size: 1, tilt: 0, brow: 0, curve: 0, mouth: 0, tear: 0, blush: 0, look: 0, squint: 0 };
const FACES = Object.fromEntries(Object.entries({
  smile: { curve: 1, blush: 0.25 },
  grin: { curve: 1, mouth: 0.4, blush: 0.2 },
  happy: { curve: 1, mouth: 0.75, blush: 0.8, squint: 0.35, size: 1.05 },
  neutral: {},
  worried: { tilt: 16, brow: 1, curve: -0.5 },
  scared: { size: 1.2, tilt: 18, brow: 1, mouth: 0.45, curve: -0.6 },
  shocked: { size: 1.35, tilt: -8, brow: 1, mouth: 1 },
  sad: { open: 0.85, tilt: 18, brow: 1, curve: -1, tear: 1 },
  crying: { open: 0.45, tilt: 20, brow: 1, curve: -1, mouth: 0.5, tear: 1, blush: 0.5 },
  angry: { tilt: -20, brow: 1, curve: -0.7, squint: 0.3 },
  determined: { tilt: -12, brow: 1, curve: 0.25, squint: 0.15 },
  sleepy: { open: 0.18, tilt: 6, brow: 0.6, curve: 0.1 },
  yawn: { open: 0.08, tilt: 8, brow: 0.7, mouth: 0.9 },
  asleep: { open: 0, curve: 0.15, blush: 0.2 },
  love: { curve: 1, mouth: 0.4, blush: 1, size: 1.1 },
}).map(([n, f]) => [n, K.map(k => f[k] ?? DEF[k])]));

// Face styles: cute (big shiny eyes), classic (small plain black ovals, like a default game face), cool (heavy lids, smirk)
// anime (big coloured eyes, small mouth), laugh (eyes close into happy arches when smiling), blank (no face)
const STYLES = Object.fromEntries(Object.entries({
  cute: { eye: 0.72, line: 13, blushK: 0.5, mouthW: 0.8 }, classic: { eye: 0.55, shine: 0, line: 13, blushK: 0 },
  cool: { eye: 0.75, lid: 0.38, brow: 0.9, line: 15, blushK: 0.3 },
  anime: { eye: 1.05, iris: 1, line: 10, blushK: 0.6, mouthW: 0.55 },
  laugh: { eye: 0.58, shine: 0, arcs: 1, line: 13, blushK: 0, mouthW: 0.78 },
  blank: { none: 1 },
}).map(([n, v]) => [n, { eye: 1, shine: 1, lid: 0, brow: 0, line: 17, blushK: 1, mouthW: 1, iris: 0, arcs: 0, none: 0, ...v }]));
function drawFace(g, p, o) {
  const st = STYLES[o.style || 'cute'], lashes = o.lashes;
  let [open, size, tilt, brow, curve, mouth, tear, blush, look, squint] = p;
  brow = Math.max(brow, st.brow); blush *= st.blushK;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, FW, FH);
  g.setTransform(1.25, 0, 0, 1.25, -300 * 0.25, -215 * 0.25 + 14);   // features 25% bigger, nudged below the fringe
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (st.none) return;
  const INK = '#151515', ey = 200 - (size - 1) * 34;
  if (blush > 0.02) { g.fillStyle = `rgba(255,105,120,${0.45 * blush})`;
    for (const x of [130, 470]) { g.beginPath(); g.ellipse(x, 300, 48, 26, 0, 0, 7); g.fill(); } }
  for (const [x, side] of [[200, -1], [400, 1]]) {
    const rx = 42 * size * st.eye, ry = 72 * size * open * st.eye;
    g.fillStyle = g.strokeStyle = INK;
    if (st.arcs && curve > 0.5 && ry > 6) { g.lineWidth = 15; g.beginPath(); g.arc(x, ey + 28, 44, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); } // happy closed eyes
    else if (ry > 6) {
      g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, 7); g.fill();
      if (st.iris) {   // coloured iris and pupil inside a dark outline, heavier upper lid
        g.fillStyle = o.iris || '#3f9be8'; g.beginPath(); g.ellipse(x + look * rx * 0.2, ey + ry * 0.12, rx * 0.8, ry * 0.8, 0, 0, 7); g.fill();
        g.fillStyle = '#0d2a4a'; g.beginPath(); g.ellipse(x + look * rx * 0.25, ey + ry * 0.18, rx * 0.42, ry * 0.45, 0, 0, 7); g.fill();
        g.lineWidth = 12; g.beginPath(); g.ellipse(x, ey, rx * 1.08, ry * 1.02, 0, 1.08 * Math.PI, 1.92 * Math.PI); g.stroke(); }
      const lx = x + look * rx * 0.35;   // shine spots follow where the eyes look
      g.fillStyle = '#fff';
      if (st.shine) { g.beginPath(); g.ellipse(lx + rx * 0.3, ey - ry * 0.42, rx * 0.34, Math.min(rx * 0.34, ry * 0.36), 0, 0, 7); g.fill();
        g.beginPath(); g.ellipse(lx - rx * 0.32, ey + ry * 0.35, rx * 0.14, Math.min(rx * 0.14, ry * 0.16), 0, 0, 7); g.fill(); }
      if (st.lid) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(x, ey - ry * (1.9 - st.lid * 1.6), rx * 1.6, ry, -side * 0.12, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
        g.lineWidth = 10; g.beginPath(); g.moveTo(x - rx * 1.1, ey - ry * (0.9 - st.lid * 1.6) + side * 6); g.lineTo(x + rx * 1.1, ey - ry * (0.9 - st.lid * 1.6) - side * 6); g.stroke(); }
      if (squint > 0.02) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(x, ey + ry * (1.55 - squint * 1.2), rx * 1.5, ry * 0.75, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; } // lower lid: cut the eye away
    } else { g.lineWidth = 13; g.beginPath(); g.arc(x, ey + 4, rx * 1.05, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke(); } // closed eye
    g.strokeStyle = INK;
    if (lashes) { g.lineWidth = 9; const top = ey - Math.max(ry, 10) * 0.85;
      for (let i = 0; i < 3; i++) { const bx = x + side * (rx * 0.35 + i * rx * 0.3), by = top + i * 10;
        g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + side * 14, by - 10, bx + side * 22, by - 24 + i * 6); g.stroke(); } }
    if (brow > 0.02) { g.globalAlpha = Math.min(brow, 1); g.lineWidth = 19;
      const ts = -side * tilt, by = ey - 72 * size * st.eye - 22; // positive tilt raises the inner ends (worried)
      g.beginPath(); g.moveTo(x - 48, by + ts); g.quadraticCurveTo(x, by - 14, x + 48, by - ts); g.stroke(); g.globalAlpha = 1; }
  }
  const my = 305;   // the face's visible area ends just below the mouth
  if (o.freckles) { g.fillStyle = o.freckles; for (const x of [150, 450]) for (const [dx, dy] of [[-18, 0], [0, 14], [18, 2], [-6, -14], [12, -12]]) { g.beginPath(); g.arc(x + dx, 268 + dy, 5, 0, 7); g.fill(); } }
  if (o.glasses) { g.strokeStyle = o.glasses; g.lineWidth = 11;
    for (const x of [200, 400]) { g.beginPath(); g.roundRect(x - 68, ey - 58, 136, 112, 26); g.stroke(); }
    g.beginPath(); g.moveTo(268, ey - 12); g.quadraticCurveTo(300, ey - 26, 332, ey - 12); g.stroke(); }
  if (o.beard) { g.fillStyle = o.beard;   // fluffy beard over cheeks and chin, with a gap for the mouth
    g.beginPath(); g.moveTo(135, 225); g.quadraticCurveTo(165, 270, 205, my - 40); g.quadraticCurveTo(300, my - 58, 395, my - 40); g.quadraticCurveTo(435, 270, 465, 225); g.lineTo(480, 420); g.lineTo(120, 420); g.closePath(); g.fill();
    for (let k = 0; k <= 8; k++) for (const sd of [-1, 1]) { g.beginPath(); g.arc(300 + sd * (165 - k * 2), 225 + k * 22, 26, 0, 7); g.fill(); }   // tufts along the edges
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(300, my + 12, 92, 28, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = g.strokeStyle = INK;
  if (mouth > 0.06) {
    g.beginPath();
    const grin = curve > 0.3, w = (80 + 15 * mouth) * st.mouthW, d = Math.min(22 + 50 * mouth, 52);
    if (grin) {   // wide crescent grin
      g.moveTo(300 - w, my - 22); g.quadraticCurveTo(300, my - 8, 300 + w, my - 22); g.quadraticCurveTo(300, my + d * 2 - 22, 300 - w, my - 22);
    } else g.ellipse(300, my + 6, 26 + 24 * mouth, 10 + 36 * mouth, 0, 0, 7);
    g.fill(); g.save(); g.clip();
    if (grin && mouth <= 0.55) {   // big toothy smile: both rows of teeth
      g.fillStyle = '#fff'; g.fillRect(150, my - 40, 300, 120);
      g.lineWidth = 5; g.strokeStyle = '#8a8a8a'; g.beginPath(); g.moveTo(170, my + d * 0.35 - 12); g.quadraticCurveTo(300, my + d * 0.35, 430, my + d * 0.35 - 12); g.stroke();
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(300 + k * 30, my - 20); g.lineTo(300 + k * 30, my + d * 0.3); g.stroke(); }
    } else {
      g.fillStyle = '#ff6f8e'; g.beginPath(); g.ellipse(300, my + 16 + 52 * mouth, 60, 30, 0, 0, 7); g.fill();     // tongue
      if (grin) { g.fillStyle = '#fff'; g.fillRect(150, my - 40, 300, 34); }                                           // top teeth
    }
    g.restore();
    if (grin) { g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(300 - w, my - 22); g.quadraticCurveTo(300, my - 8, 300 + w, my - 22); g.quadraticCurveTo(300, my + d * 2 - 22, 300 - w, my - 22); g.stroke(); }
  } else { g.lineWidth = st.line; g.beginPath(); const mw = 68 * st.mouthW; g.moveTo(300 - mw, my - curve * 26); g.quadraticCurveTo(300, my + curve * 74, 300 + mw, my - curve * 26); g.stroke(); }
  if (tear > 0.05) { g.globalAlpha = tear; g.fillStyle = '#5cc2ff';
    for (const x of [175, 425]) { g.beginPath(); g.moveTo(x, ey + 40); g.quadraticCurveTo(x - 16, ey + 120, x, ey + 140); g.quadraticCurveTo(x + 16, ey + 120, x, ey + 40); g.fill(); }
    g.globalAlpha = 1; }
}
function addFace(head, look, seed) {
  head.geometry.computeBoundingBox();
  const bb = head.geometry.boundingBox, r = (bb.max.x - bb.min.x) / 2 + 0.006, cy = (bb.max.y + bb.min.y) / 2;
  const c = document.createElement('canvas'); c.width = FW; c.height = FH;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const arc = 2.0, h = r * arc * FH / FW; // keep the drawing's proportions on the curved surface
  const geo = new THREE.CylinderGeometry(r, r, h, 48, 1, true, -arc / 2, arc);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.y = cy; m.userData.decal = true; head.add(m);
  let target = 'smile', from = FACES.smile, start = -9, lastT = -9, last = '';
  const now = t => { const k = Math.min(Math.max((t - start) / 0.18, 0), 1), e = k * k * (3 - 2 * k);
    return FACES[target].map((v, i) => from[i] + (v - from[i]) * e); };
  // face(name, t): blend to an expression over 0.18 s; eyes blink on their own every few seconds
  return (name, t, talk = 0) => {
    if (t - lastT > 0.1 || t < lastT) { target = name; from = FACES[name]; start = -9; } // a jump (a still): no blend
    else if (name !== target) { from = now(t); target = name; start = t; }
    lastT = t;
    const p = now(t), cyc = 3.1 + seed, ph = (t + seed * 1.7) % cyc;
    if (ph < 0.16) p[0] *= Math.abs(Math.cos(ph / 0.16 * Math.PI)) ** 0.6;   // blink
    if (talk) p[5] = Math.max(p[5], talk * 0.5);                              // mouth moving with the words
    const key = p.map(v => v.toFixed(3)).join();
    if (key !== last) { last = key; drawFace(g, p, look); tex.needsUpdate = true; }
  };
}

let seeds = 0; const chars = [];
// look: { lashes, style: 'cute'|'classic'|'cool', beard: colour, glasses: colour }
async function character(url, { scale = 1, face = 'smile', ...look } = {}) {
  const g = await load(url);
  g.scale.setScalar(scale);
  g.updateMatrixWorld(true);
  g.traverse(o => { if (!o.isMesh) return;
    const [base, pat] = o.material.name.split('.')[0].split('~');
    if (pat === 'strands') { o.material.map = strands; o.material.needsUpdate = true; }
    else if (pat) detail(o, PATTERN[pat]);
    else if (['shirt', 'pants', 'jacket', 'trim', 'cuff', 'cap'].includes(base)) detail(o, PATTERN.cloth); });   // fabric everywhere
  const part = n => g.getObjectByName(n);
  const rig = { root: g, torso: part('Torso'), head: part('Head'), armL: part('LeftArm'), armR: part('RightArm'), legL: part('LeftLeg'), legR: part('RightLeg') };
  rig.face = addFace(rig.head, look, (seeds++ * 0.83) % 1.3); rig.face(face, 0);
  chars.push(g);
  const torsoY = rig.torso.position.y, sd = seeds * 1.37;
  // rest(): every joint back to its neutral pose (call at the start of each frame, then add poses on top)
  rig.rest = () => { for (const k of ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) rig[k].rotation.set(0, 0, 0); rig.torso.position.y = torsoY; };
  // act(face, t, words): expression, mouth moving on this character's words (rig.who), and talking gestures
  rig.act = (face, t, words = []) => {
    let flap = 0, d = 9;
    for (const w of words) if (w.who === rig.who) {
      d = Math.min(d, t < w.s ? w.s - t : t > w.e ? t - w.e : 0);
      if (t >= w.s && t <= w.e) { const n = Math.max(1, Math.round(w.w.replace(/[^a-z]/gi, '').length / 3)); flap = Math.abs(Math.sin(Math.PI * n * (t - w.s) / Math.max(w.e - w.s, 0.05))); }
    }
    rig.face(face, t, flap);
    const env = Math.max(0, 1 - d / 0.4) ** 2 * (rig.gestures ?? 1);   // eases in and out around each line
    if (!env) return;
    rig.head.rotation.x += env * 0.07 * Math.sin(t * 8.5);
    rig.head.rotation.y += env * 0.09 * Math.sin(t * 1.9 + sd);
    rig.torso.rotation.y += env * 0.05 * Math.sin(t * 1.4 + sd);
    rig.armR.rotation.x -= env * (0.55 + 0.35 * Math.sin(t * 3.3 + sd));
    rig.armR.rotation.z += env * 0.12 * Math.sin(t * 2.1);
    rig.armL.rotation.x -= env * 0.18 * (1 + Math.sin(t * 2.7 + sd));
  };
  // walk cycle: phase in radians, amount 0..1
  rig.walk = (phase, amt = 1) => {
    const s = Math.sin(phase) * 0.65 * amt;
    rig.legL.rotation.x = s; rig.legR.rotation.x = -s;
    rig.armL.rotation.x = -s * 0.8; rig.armR.rotation.x = s * 0.8;
    rig.torso.position.y = torsoY + Math.abs(Math.cos(phase)) * 0.12 * amt;
  };
  return rig;
}

const capEl = document.querySelector('#cap span');
// caption(word, age): age = seconds since the word appeared, for a quick pop-in
function caption(text, age = 1) {
  capEl.textContent = text || '';
  const k = Math.min(age / 0.09, 1);
  capEl.style.transform = `scale(${1.18 - 0.18 * (1 - (1 - k) * (1 - k))})`;
}
// words: [{w, s}] from words.py; shows the word being spoken (minus trailing commas/full stops, like the references)
function captionWords(words, t, offset = 0) {
  let cur = null;
  for (const w of words) if (t >= w.s + offset) cur = w;
  caption(cur ? cur.w.replace(/[.,!?;:]+$/, '') : '', cur ? t - cur.s - offset : 0);
}

// Any body part inside another character, or inside a set piece (more than resting on a floor), is a clip.
function checkClips() {
  const parts = chars.map(c => { c.updateMatrixWorld(true); const l = [];
    if (!c.visible) return l;
    c.traverse(o => { if (o.isMesh && !o.userData.decal) l.push([o.name, ownBox(o).expandByScalar(-0.03)]); }); return l; });
  const hits = [], I = new THREE.Box3();
  parts.forEach((pa, i) => pa.forEach(([n, b]) => {
    parts.forEach((pb, j) => { if (j > i) pb.forEach(([m, c]) => { if (b.intersectsBox(c)) hits.push(`char${i}.${n} x char${j}.${m}`); }); });
    for (const s of setBoxes) if (b.intersectsBox(s)) { I.copy(b).intersect(s); if (I.max.y - I.min.y > 0.08) { hits.push(`char${i}.${n} x set`); break; } }
  }));
  return hits;
}
// things that move by themselves: leaves sway, one car drives down the street, clouds drift
const leaves = [], movers = [];
function alive(t) {
  for (const o of leaves) { o.rotation.z = 0.03 * Math.sin(t * 1.3 + o.position.x); o.rotation.x = 0.02 * Math.sin(t * 1.7 + o.position.z); }
  for (const o of movers) o.position.z = o.userData.z0 + ((t * 9) % 260) - 130;   // loops along the road every ~29 s
  clouds.rotation.y = t * 0.004;
}
const ctx = { THREE, scene, camera, renderer, load, character, caption, captionWords, look, aimSun, dof };
look('day');
const shot = await import(new URLSearchParams(location.search).get('shot'));
await shot.setup(ctx);
await document.fonts.ready;

window.renderAt = t => { alive(t); shot.update(t, ctx); composer.render(); };
window.checkClips = checkClips;
window.shotUpdate = t => { alive(t); shot.update(t, ctx); }; // pose only, no drawing (fast checks)
window.duration = shot.duration || 5;
window.audio = shot.audio || null;
window.ready = true;
