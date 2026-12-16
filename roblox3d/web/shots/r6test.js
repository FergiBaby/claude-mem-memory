// 4-second style test: classic blocky characters with photo-like layered clothes, strand-clump hair and drawn faces,
// on a bright green baseplate with ball trees. Three quick cuts timed to the voice-over.
import { makeR6 } from '../r6.js';
import { Sky } from 'three/addons/objects/Sky.js';
export const duration = 4;
export const audio = { file: 'shots/r6test/audio/mix.wav', offset: 0 };
const CAPS = [[0.12, 'I told Leo'], [0.68, 'ONE secret'], [1.72, 'He told the'], [2.12, 'WHOLE school']];
const ease = k => (k = Math.min(Math.max(k, 0), 1), k * k * (3 - 2 * k));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = k => 1 - (1 - Math.min(Math.max(k, 0), 1)) ** 3;
const backOut = k => (k = Math.min(Math.max(k, 0), 1), 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2);   // eases in with a small overshoot
let me, leo, kids, capEl, sky, clouds;
const SUN = [-0.93, 0.16, -0.2];   // sunset: sun just above the horizon on the left, so the sky there glows and faces get warm side light

export async function setup(ctx) {
  const { THREE, scene } = ctx;
  capEl = document.querySelector('#cap span');
  Object.assign(document.querySelector('#cap').style, { top: '15%', padding: '0 14%' });
  Object.assign(capEl.style, { font: '600 84px/1.08 Cap2, Arial, sans-serif', webkitTextStroke: '10px #000', filter: 'none', letterSpacing: '0' });
  const f = new FontFace('Cap2', 'url(/web/fonts/montserrat-latin-600-normal.woff2)', { weight: '600' }); await f.load(); document.fonts.add(f);
  ctx.ao.enabled = false;   // the ambient-occlusion pass draws dark boxes between these blocky bodies
  ctx.look('day');
  // realistic sun: physical sky (sun disc, haze), warm low sun, soft wide-penumbra shadows, gentle exposure
  const sunDir = new THREE.Vector3(...SUN).normalize(); ctx.sunDir = sunDir;
  sky = new Sky(); sky.scale.setScalar(500);
  Object.assign(sky.material.uniforms, { turbidity: { value: 9 }, rayleigh: { value: 2.6 }, mieCoefficient: { value: 0.012 }, mieDirectionalG: { value: 0.9 } });
  sky.material.uniforms.sunPosition.value.copy(sunDir); scene.add(sky); scene.background = null;
  const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(100); sky2.material.uniforms = sky.material.uniforms; envScene.add(sky2);
  scene.environment = new THREE.PMREMGenerator(ctx.renderer).fromScene(envScene).texture; scene.environmentIntensity = 0.5;
  ctx.renderer.toneMappingExposure = 0.62;
  ctx.renderer.shadowMap.type = THREE.VSMShadowMap;
  scene.traverse(o => {
    if (o.isHemisphereLight) { o.intensity = 0.4; o.color.set('#9a9cd8'); o.groundColor.set('#5a4a30'); }   // cool purple-blue fill from the evening sky
    if (o.isDirectionalLight) { o.intensity = 4.6; o.color.set('#ff9a52'); Object.assign(o.shadow, { radius: 12, blurSamples: 20, bias: -0.0006, normalBias: 0.02 });
      Object.assign(o.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 }); o.shadow.camera.updateProjectionMatrix(); }
  });
  scene.fog = new THREE.Fog('#d9a98a', 50, 320);
  // drifting clouds: a dome of soft noise clouds, lit from the sun side, grey underneath, fading at the horizon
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
        vec3 col = mix(vec3(0.45, 0.38, 0.5), vec3(1.5, 0.95, 0.62), shade) + glow * vec3(1.6, 0.8, 0.35) * (1.0 - cover * 0.5);   // orange tops, violet undersides
        gl_FragColor = vec4(col * 1.6, cover * smoothstep(0.0, 0.22, vDir.y) * 0.95);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  clouds.renderOrder = -1; clouds.frustumCulled = false; scene.add(clouds);

  // baseplate world: smooth bright grass, ball trees, simple pastel houses, soft hills
  const noise = (base, n, a) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * a})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const grass = noise('#3a9a3e', 9000, 0.12); grass.repeat.set(160, 160);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const M = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  for (const [x, z, s] of [[-8, -9, 1], [7.5, -13, 1.15], [-17, -24, 1.2], [16, -26, 1], [1, -34, 1.3], [-30, -46, 1.4], [28, -44, 1.3], [-4, -60, 1.5], [44, -70, 1.6]]) {
    add(new THREE.CylinderGeometry(0.45 * s, 0.6 * s, 6 * s, 14), M('#7a5333', 0.9), x, 3 * s, z);
    add(new THREE.SphereGeometry(3.6 * s, 40, 28), M('#2c7d32', 0.75), x, 7.6 * s, z);
  }
  const house = (x, z, w, d, wall, roof) => {
    add(new THREE.BoxGeometry(w, 7, d), M(wall, 0.8), x, 3.5, z);
    const r = add(new THREE.CylinderGeometry(0.01, w * 0.62, 3.6, 4, 1), M(roof, 0.75), x, 8.8, z); r.rotation.y = Math.PI / 4; r.scale.z = d / w;
    for (const dx of [-w * 0.28, w * 0.28]) add(new THREE.BoxGeometry(2.4, 2.2, 0.2), M('#9fd0f0', 0.15), x + dx, 4.4, z + d / 2 + 0.05);
    add(new THREE.BoxGeometry(2.2, 3.6, 0.2), M('#e9e9e9', 0.6), x, 1.8, z + d / 2 + 0.05);
  };
  house(-22, -40, 14, 10, '#f2f2f2', '#8fd19a'); house(20, -48, 16, 11, '#cfe3f2', '#6fb5c9'); house(-2, -70, 18, 12, '#f6d7b0', '#e07b4a');
  for (const [x, z, s] of [[-80, -190, 60], [10, -230, 80], [110, -200, 70]]) { const h = add(new THREE.SphereGeometry(s, 40, 20), M('#5f9a5c', 0.95), x, -s * 0.55, z); h.castShadow = false; }

  const jeans = { color: '#2c446f' };
  me = makeR6(THREE, { seed: 11, skin: '#ebb88c', face: 'calm', hair: { color: '#4a3223', sweep: 0.6, locks: 160 },
    top: { color: '#c81e24', open: true, inner: '#141414', logo: true }, pants: jeans });
  leo = makeR6(THREE, { seed: 23, skin: '#e8b489', face: 'smug', hair: { color: '#c9a66b', style: 'slick', locks: 170 },
    top: { color: '#1c47c9', zip: true, inner: '#f2f2f2', print: true }, pants: { color: '#29406a' } });
  kids = [
    makeR6(THREE, { seed: 31, skin: '#e8b98f', face: 'shock', hair: { color: '#2a1d16', style: 'part', hang: 1.6, locks: 170 },
      top: { color: '#d8d2c2', pattern: 'stripes', stripe: '#2f2e2b' }, pants: { color: '#1f2a40' } }),
    makeR6(THREE, { seed: 41, skin: '#c98e62', face: 'shock', hair: { color: '#141414', style: 'spiky', locks: 130 },
      top: { color: '#8d8f94', pattern: 'plaid', inner: '#d9d9d9' }, pants: jeans }),
  ];
  for (const c of [me, leo, ...kids]) scene.add(c.root);
}

function cam(ctx, pos, target, fov, focus, blur, t) {
  const { camera } = ctx;
  // tiny handheld drift: slow, smooth sines (no jitter)
  const d = [0.025 * Math.sin(t * 0.9) + 0.012 * Math.sin(t * 2.3), 0.02 * Math.sin(t * 1.3 + 1), 0];
  camera.position.set(pos[0] + d[0], pos[1] + d[1], pos[2]); camera.lookAt(...target); camera.fov = fov; camera.updateProjectionMatrix();
  sky.position.copy(camera.position); clouds.position.copy(camera.position); clouds.material.uniforms.time.value = t;
  ctx.aimSun(new ctx.THREE.Vector3(...target)); ctx.dof(focus ?? camera.position.distanceTo(new ctx.THREE.Vector3(...target)), blur);
}
// breathing, weight shift and small arm sway, so nobody is ever frozen
function idle(c, t, ph = 0) {
  const b = Math.sin(t * 2.2 + ph);
  c.armL.rotation.set(0.04 * Math.sin(t * 1.7 + ph), 0, 0.05 + 0.015 * b); c.armR.rotation.set(-0.04 * Math.sin(t * 1.7 + ph + 1), 0, -0.05 - 0.015 * b);
  c.legL.rotation.set(0, 0, 0); c.legR.rotation.set(0, 0, 0);
  c.head.rotation.set(0.02 * b, 0.03 * Math.sin(t * 0.8 + ph), 0);
  c.root.position.y = 0; c.root.rotation.set(0, c.root.rotation.y, 0.012 * Math.sin(t * 1.1 + ph));
  c.torso.scale.set(1, 1 + 0.006 * b, 1);
}
const ground = c => { const s = c.root.getObjectByName('contact'); s.position.y = 0.015 - c.root.position.y; s.scale.setScalar(1 - c.root.position.y * 0.6); };
const blend = (o, x, y, z, k) => o.rotation.set(lerp(o.rotation.x, x, k), lerp(o.rotation.y, y, k), lerp(o.rotation.z, z, k));

export function update(t, ctx) {
  let cap = ''; for (const [s, w] of CAPS) if (t >= s) cap = w;
  capEl.textContent = cap;
  kids.forEach(k => (k.root.visible = false));
  if (t < 1.66) {            // 1. whispering the secret: lean in, hand comes up to the mouth
    const k = ease(t / 1.66), up = backOut((t - 0.1) / 0.45);
    for (const c of [me, leo]) c.root.visible = true;
    me.root.position.set(-1.45, 0, 0); me.root.rotation.y = Math.PI / 2 - 0.5; idle(me, t); me.face('calm');
    me.root.rotation.z = -0.07 * up; blend(me.armR, -1.35, 0, 0.3, up); blend(me.head, 0.02, 0.15, -0.09, up);
    leo.root.position.set(1.45, 0, 0); leo.root.rotation.y = -(Math.PI / 2 - 0.55); idle(leo, t, 2); leo.face('smug');
    blend(leo.head, 0.0, -0.25, 0.1 + 0.025 * Math.sin(t * 2.5), easeOut(t / 0.6));
    cam(ctx, [lerp(0.3, 0, k), lerp(3.9, 4.1, k), lerp(12.5, 11, k)], [0, 3.55, 0], 38, null, 0.35, t);
  } else if (t < 2.86) {     // 2. Leo shouts it to everyone: arms swing up, smooth bounces
    const lt = t - 1.66, up = backOut(lt / 0.3), w = Math.sin(lt * 9);
    me.root.visible = false; leo.root.visible = true;
    leo.root.rotation.y = -0.2; idle(leo, t); leo.face('shout');
    leo.root.position.set(0, 0.16 * Math.sin(lt * 5.5) ** 2 * up, 0);
    blend(leo.armL, -2.7 + 0.28 * w, 0, 0.25, up); blend(leo.armR, -2.5 - 0.28 * w, 0, -0.25, up);
    blend(leo.head, -0.12, 0.07 * Math.sin(lt * 9 + 0.6), 0.03 * w, up);
    kids.forEach((c, i) => { c.root.visible = true; c.root.position.set(i ? 2.9 : -2.8, 0, i ? -10 : -8); c.root.rotation.y = (i ? -0.5 : 0.45) * easeOut(lt / 0.5); idle(c, t, i * 3);
      const r = backOut((lt - 0.15 - i * 0.1) / 0.35); blend(c.armL, -0.7, 0, 0.5, r); blend(c.armR, -0.7, 0, -0.5, r); ground(c); });
    cam(ctx, [0.7, 4.4, lerp(7.2, 6.4, ease(lt / 1.2))], [0, 4.2, 0], 40, null, 0.75, t);
  } else {                   // 3. my face when I find out: quick smooth push-in, head recoils and settles
    const lt = t - 2.86, punch = easeOut(lt / 0.3), rec = Math.exp(-lt * 6) * Math.sin(lt * 22);
    leo.root.visible = false; me.root.visible = true;
    me.root.position.set(0, 0, 0); me.root.rotation.y = 0.12; idle(me, t); me.face('shock');
    const up = backOut(lt / 0.3); blend(me.armL, -0.5, 0, 0.45, up); blend(me.armR, -0.5, 0, -0.45, up);
    me.head.rotation.set(-0.12 - 0.08 * rec, 0.02 * rec, 0);
    cam(ctx, [0, lerp(6.0, 5.7, punch) - 0.08 * lt, lerp(5.8, 3.7, punch) - 0.2 * lt], [0, 4.6, 0], 40, null, 0.9, t);
  }
  for (const c of [me, leo]) ground(c);
}
