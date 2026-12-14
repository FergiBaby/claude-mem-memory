// Shared stage: renderer, film look (soft shadows, reflections, depth of field, glow), sets, characters, faces, captions.
// A shot module (web/shots/<name>.js) exports duration, setup(ctx) and update(t, ctx); the recorder calls window.renderAt(t).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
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
  golden: { top: '#5d9fe8', horizon: '#ffd39a', fog: '#f1cf9e', sunColor: '#ffcf8a', sun: 4.2, sunDir: [-0.6, 0.5, 0.62], hemi: 0.7 },
  day: { top: '#5aa6ee', horizon: '#cfe9ff', fog: '#cfe9ff', sunColor: '#fff4e0', sun: 2.8, sunDir: [-0.4, 0.8, 0.45], hemi: 1.2 },
};
function look(name) {
  const L = LOOKS[name];
  scene.background = sky(L.top, L.horizon);
  scene.fog = new THREE.Fog(L.fog, 60, 190);
  sun.color.set(L.sunColor); sun.intensity = L.sun; hemi.intensity = L.hemi;
  ctx.sunDir = new THREE.Vector3(...L.sunDir).normalize();
}
// keep the shadow box centred on what the camera looks at
function aimSun(target) {
  sun.target.position.copy(target);
  sun.position.copy(target).addScaledVector(ctx.sunDir, 80);
}

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 20, aperture: 0.0, maxblur: 0.025 });
composer.addPass(bokeh);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.5, 0.92));
composer.addPass(new OutputPass());
// focus: distance from the camera that is sharp; blur: 0 = all sharp, 1 = close-up blur
function dof(focus, blur) { bokeh.uniforms.focus.value = focus; bokeh.uniforms.aperture.value = blur * 0.025; }

const loader = new GLTFLoader();
async function load(url) {
  const g = (await loader.loadAsync(url)).scene;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  return g;
}

// ---- Faces: drawn on a canvas, wrapped round the front of the cylinder head ----
const FW = 600, FH = 386; // canvas matches the face area's real proportions
function drawFace(g, e) {
  g.clearRect(0, 0, FW, FH);
  g.fillStyle = g.strokeStyle = '#161616'; g.lineCap = 'round';
  const eye = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + rx * 0.3, y - ry * 0.4, rx * 0.32, rx * 0.32, 0, 0, 7); g.fill(); g.fillStyle = '#161616'; };
  const big = e === 'shocked' ? 1.35 : 1;
  const ey = e === 'shocked' ? 150 : 160;
  eye(220, ey, 26 * big, 44 * big); eye(380, ey, 26 * big, 44 * big);
  g.lineWidth = 16;
  const brow = (x, tilt) => { g.beginPath(); g.moveTo(x - 38, 82 + tilt); g.lineTo(x + 38, 82 - tilt); g.stroke(); };
  if (e === 'worried' || e === 'sad') { brow(220, 14); brow(380, -14); }
  if (e === 'angry') { brow(220, -16); brow(380, 16); }
  if (e === 'shocked') { brow(220, -6); brow(380, 6); }
  g.lineWidth = 15;
  g.beginPath();
  if (e === 'smile') g.arc(300, 225, 78, 0.18 * Math.PI, 0.82 * Math.PI);
  else if (e === 'shocked') { g.ellipse(300, 288, 34, 44, 0, 0, 7); g.fill(); }
  else if (e === 'worried') { g.moveTo(246, 292); g.bezierCurveTo(272, 270, 300, 300, 326, 280); g.lineTo(354, 290); }
  else if (e === 'sad') g.arc(300, 330, 60, 1.2 * Math.PI, 1.8 * Math.PI);
  else g.moveTo(262, 286), g.lineTo(338, 286); // neutral
  g.stroke();
  if (e === 'sad') { g.fillStyle = '#6cc6ff'; g.beginPath(); g.ellipse(390, 230, 12, 20, 0, 0, 7); g.fill(); }
}
function addFace(head) {
  head.geometry.computeBoundingBox();
  const bb = head.geometry.boundingBox, r = (bb.max.x - bb.min.x) / 2 + 0.006, cy = (bb.max.y + bb.min.y) / 2;
  const c = document.createElement('canvas'); c.width = FW; c.height = FH;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const arc = 1.9, h = r * arc * FH / FW; // keep the drawing's proportions on the curved surface
  const geo = new THREE.CylinderGeometry(r, r, h, 48, 1, true, -arc / 2, arc);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.y = cy; head.add(m);
  let cur = null;
  return e => { if (e !== cur) { cur = e; drawFace(g, e); tex.needsUpdate = true; } };
}

async function character(url, { scale = 1, face = 'smile' } = {}) {
  const g = await load(url);
  g.scale.setScalar(scale);
  const part = n => g.getObjectByName(n);
  const rig = { root: g, torso: part('Torso'), head: part('Head'), armL: part('LeftArm'), armR: part('RightArm'), legL: part('LeftLeg'), legR: part('RightLeg') };
  rig.face = addFace(rig.head); rig.face(face);
  const torsoY = rig.torso.position.y;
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

const ctx = { THREE, scene, camera, renderer, load, character, caption, captionWords, look, aimSun, dof };
look('day');
const shot = await import(new URLSearchParams(location.search).get('shot'));
await shot.setup(ctx);
await document.fonts.ready;

window.renderAt = t => { shot.update(t, ctx); composer.render(); };
window.duration = shot.duration || 5;
window.audio = shot.audio || null;
window.ready = true;
