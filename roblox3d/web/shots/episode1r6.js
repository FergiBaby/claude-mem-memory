// Episode 1: "The Yellow Door", in the blocky-character style (web/r6.js): sunset street opening, then the living room
// by day and at midnight. Same voices, music and shot timing as episode1.js. Record at 60 fps for smooth motion.
import { makeR6 } from '../r6.js';
import { Sky } from 'three/addons/objects/Sky.js';
const WORDS = await (await fetch('/shots/episode1/audio/words.json')).json();
export const audio = { file: 'shots/episode1/audio/mix.wav', offset: 0 };
const END = WORDS.at(-1).e;
export const duration = Math.ceil((END + 2.2) * 60) / 60;

const line = i => WORDS.filter(w => w.line === i);
const at = (i, k = 0) => Math.max(0, line(i)[k].s - 0.12);   // shot start: just before line i (word k) begins
const SET = 2.5, PAVE = 0.22 * SET + 0.005, STRIDE = 4.1;
const R = [-1200, 0, 0];                                        // the living room sits far from the street
const room = (x, y, z) => [x + R[0], y + R[1], z + R[2]];
const ease = k => (k = Math.min(Math.max(k, 0), 1), k * k * (3 - 2 * k));
const lerp = (a, b, k) => a + (b - a) * k;

// every character: own outfit, own haircut
const J = c => ({ color: c });
const CAST = {
  dad: { s: 1.08, skin: '#e9b48a', face: 'neutral', hair: { color: '#3a3633', style: 'slick' }, top: { color: '#4f6a45', pattern: 'plaid', inner: '#e8e8e8' }, pants: J('#25324a') },
  tyler: { s: 0.85, skin: '#ebb88c', hair: { color: '#4a3223', style: 'swept', sweep: 0.6, locks: 160 }, top: { color: '#c81e24', open: true, inner: '#141414', logo: true }, pants: J('#2c446f') },
  max: { s: 0.85, skin: '#f0c6a0', hair: { color: '#c9a66b', style: 'spiky', locks: 130 }, top: { color: '#1c47c9', zip: true, inner: '#f2f2f2', print: true }, pants: J('#29406a') },
  jayden: { s: 0.95, skin: '#8a5a3c', faceless: true, hair: { color: '#141414', style: 'buzz' }, top: { color: '#3b3d44' }, pants: J('#1f2a40') },
  maya: { s: 0.95, skin: '#c98e62', hair: { color: '#2a1d16', style: 'part', hang: 1.6, locks: 170 }, top: { color: '#d8d2c2', pattern: 'stripes', stripe: '#2f2e2b' }, pants: J('#2c446f') },
  lily: { s: 0.8, skin: '#f2c9a6', hair: { color: '#8a3b1e', style: 'part', locks: 150 }, top: { color: '#e58fb2' }, pants: J('#3a5687') },
  sam: { s: 1.0, skin: '#6e4630', hair: { color: '#161210', style: 'curly', locks: 220 }, top: { color: '#2f7d4f', open: true, inner: '#f2d04a' }, pants: J('#2c446f') },
  kid: { s: 0.8, skin: '#e8b98f', hair: { color: '#6b4a2e', style: 'swept', sweep: 0, locks: 150 }, top: { color: '#e8742a', zip: true, inner: '#f2f2f2' }, pants: J('#25324a') },
};
const SUN = [-0.93, 0.16, -0.2];   // sunset sun, low on the left (the look picked from the test clip)
let sky, clouds, mood = '', capEl, CHUNKS;
const rig = {};
let house, door, underGlow, windowSky, lampShade, ceilingLight, redLight, lampLight, moonFill;

export async function setup(ctx) {
  const { THREE, scene } = ctx;
    await ctx.load('/assets/street.glb', { scale: SET, set: true });
  house = await ctx.load('/assets/house.glb', { set: true, pos: R });
  door = house.getObjectByName('YellowDoor');
  underGlow = house.getObjectByName('UnderGlow');
  const mesh = n => { let m; house.getObjectByName(n).traverse(o => { if (o.isMesh) m = o; }); return m; };
  windowSky = mesh('WindowSky'); lampShade = mesh('LampShade'); ceilingLight = mesh('CeilingLight');
  redLight = new THREE.PointLight('#ff2a2a', 0, 30, 1.6); redLight.position.set(...room(0.4, 4.5, -12.6)); scene.add(redLight);
  lampLight = new THREE.PointLight('#ffd9a0', 0, 30, 1.6); lampLight.position.set(...room(-12.6, 6.2, -8)); scene.add(lampLight);
  moonFill = new THREE.PointLight('#7f95ff', 0, 40, 1.2); moonFill.position.set(...room(-12, 8, 4)); scene.add(moonFill);
  CAST.dad.seed = 3; Object.values(CAST).forEach((c, i) => (c.seed ??= 11 + i * 12));
  for (const [n, c] of Object.entries(CAST)) {
    const r = makeR6(THREE, { ...c, face: 'smile' }); r.root.scale.setScalar(c.s); scene.add(r.root);
    r.who = n; rig[n] = r; ctx.chars.push(r.root);   // included in the clipping check (render.cjs --check)
    if (c.faceless) { const act = r.act; r.act = (f, t, w) => act('blank', t, w); }
  }
  ctx.ao.enabled = false;   // the ambient-occlusion pass draws dark boxes between these blocky bodies
  ctx.renderer.shadowMap.type = THREE.VSMShadowMap;
  scene.traverse(o => { if (o.isDirectionalLight) Object.assign(o.shadow, { radius: 12, blurSamples: 20, bias: -0.0006, normalBias: 0.02 }); });
  // sunset sky: physical sky with the sun low on the left, plus a dome of drifting clouds lit orange from that side
  const sunDir = new THREE.Vector3(...SUN).normalize();
  sky = new Sky(); sky.scale.setScalar(500);
  Object.assign(sky.material.uniforms, { turbidity: { value: 9 }, rayleigh: { value: 2.6 }, mieCoefficient: { value: 0.012 }, mieDirectionalG: { value: 0.9 } });
  sky.material.uniforms.sunPosition.value.copy(sunDir); scene.add(sky);
  const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(100); sky2.material.uniforms = sky.material.uniforms; envScene.add(sky2);
  sky.userData.env = new THREE.PMREMGenerator(ctx.renderer).fromScene(envScene).texture;
  clouds = new THREE.Mesh(new THREE.SphereGeometry(450, 64, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: { sun: { value: sunDir }, time: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`,
    fragmentShader: `uniform vec3 sun; uniform float time; varying vec3 vDir;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * n(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
      void main() {
        if (vDir.y < 0.0) discard;
        vec2 uv = vDir.xz / (vDir.y + 0.12) * 1.3 + vec2(time * 0.02, time * 0.006);
        float d = fbm(uv), cover = smoothstep(0.5, 0.78, d);
        float lit = fbm(uv + normalize(sun.xz) * 0.09);
        float shade = clamp(0.62 + (d - lit) * 5.0, 0.35, 1.0);
        float glow = pow(max(dot(vDir, sun), 0.0), 6.0);
        vec3 col = mix(vec3(0.45, 0.38, 0.5), vec3(1.5, 0.95, 0.62), shade) + glow * vec3(1.6, 0.8, 0.35) * (1.0 - cover * 0.5);
        gl_FragColor = vec4(col * 1.6, cover * smoothstep(0.0, 0.22, vDir.y) * 0.95);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  clouds.renderOrder = -1; clouds.frustumCulled = false; scene.add(clouds);
  // captions: short phrases (up to 3 words, broken at punctuation) near the top, like the references
  capEl = document.querySelector('#cap span');
  Object.assign(document.querySelector('#cap').style, { top: '15%', padding: '0 14%' });
  Object.assign(capEl.style, { font: '600 84px/1.08 Cap2, Arial, sans-serif', webkitTextStroke: '10px #000', filter: 'none', letterSpacing: '0' });
  const f = new FontFace('Cap2', 'url(/web/fonts/montserrat-latin-600-normal.woff2)', { weight: '600' }); await f.load(); document.fonts.add(f);
  CHUNKS = [];
  for (const w of WORDS) {
    const c = CHUNKS.at(-1);
    if (!c || c.n >= 3 || c.line !== w.line || /[.,!?]$/.test(c.last)) CHUNKS.push({ s: w.s, text: w.w, n: 1, line: w.line, last: w.w });
    else { c.text += ' ' + w.w; c.n++; c.last = w.w; }
  }
  CHUNKS.forEach(c => (c.text = c.text.replace(/[.,!?;:]+$/, '')));
}

// ---- lighting: 'sunset' (street), 'day' (room), 'night' ----
function setMood(ctx, name) {
  if (name === mood) return; mood = name;
  const { scene, THREE } = ctx, sunset = name === 'sunset';
  ctx.look(sunset ? 'golden' : name);
  sky.visible = clouds.visible = sunset;
  scene.traverse(o => {
    if (o.isHemisphereLight) { o.intensity = sunset ? 0.4 : o.intensity; o.color.set(sunset ? '#9a9cd8' : '#cfe8ff'); o.groundColor.set(sunset ? '#5a4a30' : '#6a8a4a'); }
    if (o.isDirectionalLight && sunset) { o.intensity = 4.6; o.color.set('#ff9a52'); }
  });
  if (sunset) {
    ctx.sunDir = new THREE.Vector3(...SUN).normalize(); scene.background = null;
    scene.environment = sky.userData.env; scene.environmentIntensity = 0.5;
    scene.fog = new THREE.Fog('#d9a98a', 50, 320);
  }
  ctx.renderer.toneMappingExposure = sunset ? 0.62 : name === 'day' ? 0.85 : 0.95;
}

// ---- helpers for posing ----
function show(list) {   // only these characters are on screen; park the rest far apart
  Object.entries(rig).forEach(([n, r], i) => { r.root.visible = list.includes(n); if (!r.root.visible) r.root.position.set(5000 + i * 20, 0, 0); });
}
function place(n, x, z, ry = 0, y = 0) { const r = rig[n]; r.root.position.set(...room(x, y, z)); r.root.rotation.y = ry; return r; }
function cam(ctx, pos, target, fov, focus, blur = 0.15) {
  const { camera, THREE } = ctx;
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.set(...pos); camera.lookAt(...target);
  sky.position.copy(camera.position); clouds.position.copy(camera.position);
  ctx.aimSun(new THREE.Vector3(...target));
  ctx.dof(focus ?? camera.position.distanceTo(new THREE.Vector3(...target)), blur);
}
function lights(night, { glow = 0, under = false, doorOpen = 0 } = {}) {
  windowSky.material.emissive.set(night ? '#1a2a6a' : '#bfe3ff'); windowSky.material.color.set(night ? '#1a2a6a' : '#bfe3ff');
  lampShade.material.emissiveIntensity = night ? 0 : 1.2;
  ceilingLight.material.emissiveIntensity = night ? 0 : 1.0;
  lampLight.intensity = night ? 0 : 60;
  moonFill.intensity = night ? 45 : 0;
  redLight.intensity = glow;
  underGlow.visible = under;
  door.rotation.y = doorOpen;
  door.traverse(o => { if (o.isMesh) { o.material.emissive.set('#ffc21a'); o.material.emissiveIntensity = night ? 0.09 : 0; } });   // keeps the yellow door yellow in moonlight
}

// ---- the shots ----
const SHOTS = [
  // 0. Hook: the whole family walking home down the street at golden hour
  { t: () => 0, go(ctx, t, lt, len) {
    setMood(ctx, 'sunset'); show(Object.keys(CAST)); lights(false);
    const rows = [['tyler', 'max'], ['lily', 'kid'], ['maya', 'sam'], ['dad', 'jayden']];
    const walked = 3.4 * t, z0 = -40 + walked;
    rows.forEach((pair, row) => pair.forEach((n, side) => {
      const r = rig[n]; r.root.position.set(side ? 19.6 : 15.0, PAVE, z0 - row * 4.6); r.root.rotation.y = 0;
      r.gestures = 0.3; r.walk(walked / STRIDE * Math.PI * 2 + row + side * 0.5, 1); r.act(n === 'tyler' ? 'grin' : n === 'max' || n === 'sam' ? 'grin' : 'smile', t, WORDS);
    }));
    const k = ease(lt / len);
    cam(ctx, [lerp(8, 12, k), lerp(26, 8, k), z0 + lerp(22, 9, k)], [17.3, lerp(1, 3.5, k), z0 - 5], lerp(60, 50, k), null, 0.08);
  } },
  // 1. Dad, close: "Never open the yellow door."
  { t: () => at(1), go(ctx, t, lt, len) {
    setMood(ctx, 'day'); show(['dad']); lights(false);
    place('dad', 0, -4).act('determined', t, WORDS);
    const k = ease(lt / len);
    cam(ctx, room(0.9, 5.0, lerp(4.6, 3.2, k)), room(0, 4.9, -4), 34, null, 0.5);
  } },
  // 2. "He said it every night. Even at breakfast." — Dad wags a finger at the kids
  { t: () => at(2), go(ctx, t, lt, len) {
    setMood(ctx, 'day'); show(['dad', 'tyler', 'lily', 'max', 'kid']); lights(false);
    place('dad', 0, -5.5).act('angry', t, WORDS);
    rig.dad.armR.rotation.x = -1.55; rig.dad.armR.rotation.z = 0.32 * Math.sin(t * 14);   // finger wag
    rig.dad.armL.rotation.set(-0.3, 0, 0.5);   // other hand on hip
    [['tyler', -3.0, 2.2], ['lily', 1.4, 2.8], ['max', 5.8, 2.2], ['kid', -7.4, 2.8]].forEach(([n, x, z]) => place(n, x, z, Math.PI).act('worried', t, WORDS));
    const k = ease(lt / len);
    cam(ctx, room(lerp(2.6, 1.6, k), 6.2, 11), room(0, 4.6, -5.5), 36, 16.5, 0.4);
  } },
  // 3. "We never asked why." — slide across the kids
  { t: () => at(3), go(ctx, t, lt, len) { lineup(ctx, t, lt, len, false); } },
  // 4. "Until we noticed Jayden." — everyone turns to the boy with no face
  { t: () => at(3, 4), go(ctx, t, lt, len) { lineup(ctx, t, lt, len, true); } },
  // 5. Maya, whispering: "He opened it last summer, and came back without a face."
  { t: () => at(4), go(ctx, t, lt, len) {
    setMood(ctx, 'day'); show(['maya', 'jayden']); lights(false);
    place('maya', 1.6, -2, -0.25).act('scared', t, WORDS);
    rig.maya.armL.rotation.x = -0.5; rig.maya.armL.rotation.z = -0.25;   // hand up, like whispering a secret
    place('jayden', -3.2, 2.2, 0.35).act('neutral', t, WORDS);
    const k = ease(lt / len);
    cam(ctx, room(lerp(-1.2, -0.6, k), 4.4, lerp(7.5, 6.2, k)), room(1.6, 4.3, -2), 32, null, 0.6);
  } },
  // 6. Max dares Tyler: "Bet you won't even touch the handle."
  { t: () => at(5), go(ctx, t, lt, len) {
    setMood(ctx, 'day'); show(['max', 'tyler']); lights(false);
    place('max', 2.2, 0, -0.85).act('grin', t, WORDS);
    rig.max.armR.rotation.x = -1.5; rig.max.armR.rotation.z = -0.1;   // points right at Tyler
    place('tyler', -2.2, 0, 0.85).act('worried', t, WORDS);
    const k = ease(lt / len);
    cam(ctx, room(0.3, 4.6, lerp(15.5, 13.5, k)), room(0, 3.4, 0), 48, null, 0.2);
  } },
  // 7. Tyler, close: "Bet I will."
  { t: () => at(6), go(ctx, t, lt, len) {
    setMood(ctx, 'day'); show(['tyler']); lights(false);
    place('tyler', 0, 0, 0.2).act('determined', t, WORDS);
    rig.tyler.armR.rotation.x = -2.85 - 0.3 * Math.abs(Math.sin(t * 7)); rig.tyler.armR.rotation.z = 0.12;   // fist pump
    const k = ease(lt / len);
    cam(ctx, room(0.8, 4.0, lerp(10.0, 9.0, k)), room(0, 3.8, 0), 38, null, 0.6);   // wide enough to see the fist pump
  } },
  // 8. Midnight: the empty room, slow push towards the door
  { t: () => at(7), go(ctx, t, lt, len) {
    setMood(ctx, 'night'); show([]); lights(true);
    const k = ease(lt / len);
    cam(ctx, room(lerp(4, 1.5, k), lerp(6.5, 5, k), lerp(14, 3, k)), room(0, 4, -10), 40, null, 0.1);
  } },
  // 9. "So at midnight, I snuck downstairs." — Tyler tiptoes from the stairs
  { t: () => at(8), go(ctx, t, lt, len) { sneak(ctx, t, false); } },
  // 10. "There was a light under the door." — low shot, red glow under the door
  { t: () => at(9), go(ctx, t, lt, len) { sneak(ctx, t, true); } },
  // 11. Lily, from the stairs: "Tyler, don't do it!"
  { t: () => at(10), go(ctx, t, lt, len) {
    setMood(ctx, 'night'); show(['lily']); lights(true, { glow: 25, under: true });
    place('lily', 8.2, 1.5, -0.7).act('scared', t, WORDS);
    rig.lily.armR.rotation.x = -1.25;   // reaching out
    const k = ease(lt / len);
    cam(ctx, room(lerp(4.6, 5.2, k), 4.0, lerp(7.6, 6.6, k)), room(8.2, 3.6, 1.5), 34, null, 0.5);
  } },
  // 12. "I grabbed the handle anyway." — over the shoulder, hand to the knob
  { t: () => at(11), go(ctx, t, lt, len) {
    setMood(ctx, 'night'); show(['tyler']); lights(true, { glow: 35, under: true });
    place('tyler', 0.6, -7.8, Math.PI).act('scared', t, WORDS);
    rig.tyler.armR.rotation.x = -lerp(0.2, 1.25, ease(lt / 0.8));
    const k = ease(lt / len);
    cam(ctx, room(lerp(-2.6, -2.0, k), 5.2, lerp(-1.8, -2.8, k)), room(0.8, 3.4, -9.4), 40, null, 0.3);
  } },
  // 13. "Come in, Tyler." — from inside the dark room, the door creaks open on him
  { t: () => at(12), go(ctx, t, lt, len) {
    setMood(ctx, 'night'); show(['tyler']); const k = ease(lt / len);
    lights(true, { glow: lerp(30, 90, k), under: true, doorOpen: 1.2 * ease(lt / 1.3) });
    place('tyler', 0.6, -7.8, Math.PI).act('shocked', t, WORDS);
    cam(ctx, room(1.6, 4.5, -12.2), room(0.6, 3.7, -7.8), lerp(46, 40, k), null, 0.2);
  } },
  // 14. "That was Dad's voice." — Tyler, close, red light on his face
  { t: () => at(13), go(ctx, t, lt, len) {
    setMood(ctx, 'night'); show(['tyler']); lights(true, { glow: 80, under: true, doorOpen: 1.2 });
    place('tyler', 0.6, -7.8, Math.PI).act('scared', t, WORDS);
    const k = ease(lt / len);
    cam(ctx, room(1.0, 4.0, lerp(-11.2, -10.6, k)), room(0.6, 3.95, -7.8), 40, null, 0.4);
  } },
  // 15. "But Dad was standing right behind me." — wide: Dad is right there; Tyler turns
  { t: () => at(14), go(ctx, t, lt, len) {
    setMood(ctx, 'night'); show(['tyler', 'dad']); lights(true, { glow: 80, under: true, doorOpen: 1.2 });
    const turn = ease((t - line(14)[5].s + 0.1) / 0.45);   // turns round on "behind"
    place('tyler', 0.6, -7.5, Math.PI * (1 - turn)).act(turn > 0.5 ? 'shocked' : 'scared', t, WORDS);
    place('dad', 0.6, -4.0, Math.PI).act('neutral', t, WORDS);
    const k = ease(lt / len);
    cam(ctx, room(lerp(9.6, 8.8, k), 4.6, -6.2), room(0.6, 4.0, -6.2), 62, null, 0.15);
  } },
  // 16. Dad, low angle: "Who are you talking to?" ... then a creepy grin. Part 2?
  { t: () => at(15), go(ctx, t, lt, len) {
    setMood(ctx, 'night'); show(['dad']); lights(true, { glow: 80, under: true, doorOpen: 1.2 });
    rig.dad.gestures = 0.35;
    place('dad', 0.6, -4.6, Math.PI).act(t > END + 0.5 ? 'grin' : 'neutral', t, WORDS);
    const k = ease(lt / len);
    cam(ctx, room(0.5, lerp(3.4, 3.8, k), lerp(-9.4, -8.4, k)), room(0.6, 5.0, -4.6), 40, null, 0.4);
  } },
];

function lineup(ctx, t, lt, len, turn) {
  setMood(ctx, 'day'); show(['sam', 'jayden', 'maya', 'kid', 'tyler', 'lily', 'max']); lights(false);
  const spots = { sam: [-4.4, -3], jayden: [0, -3], maya: [4.4, -3], kid: [-6.6, 1.5], tyler: [-2.2, 1.5], lily: [2.2, 1.5], max: [6.6, 1.5] };
  for (const [n, [x, z]] of Object.entries(spots)) {
    const r = place(n, x, z, 0);
    r.act(n === 'jayden' ? 'neutral' : turn ? 'worried' : n === 'max' ? 'smile' : 'neutral', t, WORDS);
    if (turn && n !== 'jayden') r.head.rotation.y += (x < 0 ? 0.8 : -0.8) * ease((lt - 0.2) / 0.3); r.torso.rotation.y += (x < 0 ? 0.25 : -0.25) * ease((lt - 0.2) / 0.3);
  }
  const k = ease(lt / len);
  if (!turn) cam(ctx, room(lerp(-7, 7, k), 4.8, 12.5), room(lerp(-4, 4, k), 3.6, -1), 36, 13.5, 0.15);
  else cam(ctx, room(0, lerp(4.8, 4.5, k), lerp(13, 6.5, k)), room(0, 4.3, -3), lerp(36, 30, k), null, 0.35);
}

// Tyler tiptoes from the foot of the stairs to the door (one path across shots 9 and 10)
function sneak(ctx, t, low) {
  setMood(ctx, 'night'); show(['tyler']); lights(true, { glow: low ? 25 : 0, under: low });
  const t0 = at(8), t1 = at(10) - 0.6, k = Math.min(Math.max((t - t0) / (t1 - t0), 0), 1);
  const x = lerp(8.4, 0.6, k), z = lerp(1.0, -7.8, k), dist = Math.hypot(7.8, 8.8) * k;
  const r = place('tyler', x, z, Math.PI + Math.atan2(7.8, 8.8) * Math.min(1, (1 - k) / 0.2));   // squares up to the door as he arrives
  r.walk(dist / 2.6 * Math.PI * 2, 0.55 * Math.min(1, (1 - k) * 8));   // steps settle as he arrives
  r.torso.rotation.x = 0.18;                                 // crouched, sneaking
  r.armL.rotation.x -= 0.45; r.armR.rotation.x -= 0.45;        // arms up, tiptoe pose
  r.act(low ? 'scared' : 'worried', t, WORDS);
  if (!low) cam(ctx, room(x - 6.5, 5.2, z + 7.5), room(x, 3.2, z), 40, null, 0.2);
  else cam(ctx, room(-2.8, 0.9, -4.2), room(0.4, 0.6, -10), 46, null, 0.15);
}

export function update(t, ctx) {
  for (const r of Object.values(rig)) { r.rest(); r.gestures = 1; }
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].t()) i++;
  const s = SHOTS[i], st = s.t(), len = (SHOTS[i + 1]?.t() ?? duration) - st;
  s.go(ctx, t, t - st, len);
  clouds.material.uniforms.time.value = t;
  let cap = ''; for (const c of CHUNKS) if (t >= c.s) cap = c.text;
  capEl.textContent = t > END + 0.6 ? 'PART 2?' : cap;
}
