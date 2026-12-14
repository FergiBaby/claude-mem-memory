// Shared stage: renderer, Roblox-style lighting and ground, character loading.
// A shot module (web/shots/<name>.js) exports setup(ctx) and update(t, ctx); the recorder calls window.renderAt(t).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fd3ff');
scene.fog = new THREE.Fog('#8fd3ff', 40, 120);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 500);

scene.add(new THREE.HemisphereLight('#ffffff', '#5a7a3a', 1.6));
const sun = new THREE.DirectionalLight('#fff4e0', 2.4);
sun.position.set(12, 25, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#5fb84a', roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const loader = new GLTFLoader();
async function character(url) {
  const g = (await loader.loadAsync(url)).scene;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const part = n => g.getObjectByName(n);
  // rest rotations so poses are offsets from the modelled pose
  const rig = { root: g, torso: part('Torso'), head: part('Head'), armL: part('LeftArm'), armR: part('RightArm'), legL: part('LeftLeg'), legR: part('RightLeg') };
  scene.add(g);
  return rig;
}

const cap = document.getElementById('cap');
const ctx = { THREE, scene, camera, renderer, character, caption: s => { cap.textContent = s || ''; } };
const shot = await import(new URLSearchParams(location.search).get('shot'));
await shot.setup(ctx);

window.renderAt = t => { shot.update(t, ctx); renderer.render(scene, camera); };
window.duration = shot.duration || 5;
window.ready = true;
