// 4-second style test: classic blocky characters with photo-like layered clothes, strand-clump hair and drawn faces,
// on a bright green baseplate with ball trees. Three quick cuts timed to the voice-over.
import { makeR6 } from '../r6.js';
export const duration = 4;
export const audio = { file: 'shots/r6test/audio/mix.wav', offset: 0 };
const CAPS = [[0.12, 'I told Leo'], [0.68, 'ONE secret'], [1.72, 'He told the'], [2.12, 'WHOLE school']];
const ease = k => (k = Math.min(Math.max(k, 0), 1), k * k * (3 - 2 * k));
const lerp = (a, b, k) => a + (b - a) * k;
let me, leo, kids, capEl;

export async function setup(ctx) {
  const { THREE, scene } = ctx;
  capEl = document.querySelector('#cap span');
  Object.assign(document.querySelector('#cap').style, { top: '15%', padding: '0 14%' });
  Object.assign(capEl.style, { font: '600 84px/1.08 Cap2, Arial, sans-serif', webkitTextStroke: '10px #000', filter: 'none', letterSpacing: '0' });
  const f = new FontFace('Cap2', 'url(/web/fonts/montserrat-latin-600-normal.woff2)', { weight: '600' }); await f.load(); document.fonts.add(f);
  ctx.renderer.toneMappingExposure = 0.92;
  ctx.ao.enabled = false;   // the ambient-occlusion pass draws dark boxes between these blocky bodies
  ctx.look('day'); scene.environmentIntensity = 1.0;          // bright, soft fill so shadows stay light like the references
  scene.traverse(o => { if (o.isHemisphereLight) o.intensity = 1.5; if (o.isDirectionalLight) o.intensity = 2.3; });

  // baseplate world: smooth bright grass, ball trees, simple pastel houses, soft hills
  const noise = (base, n, a) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * a})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const grass = noise('#2fae52', 6000, 0.08); grass.repeat.set(160, 160);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const M = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  for (const [x, z, s] of [[-8, -9, 1], [7.5, -13, 1.15], [-17, -24, 1.2], [16, -26, 1], [1, -34, 1.3], [-30, -46, 1.4], [28, -44, 1.3], [-4, -60, 1.5], [44, -70, 1.6]]) {
    add(new THREE.CylinderGeometry(0.45 * s, 0.6 * s, 6 * s, 14), M('#7a5333', 0.9), x, 3 * s, z);
    add(new THREE.SphereGeometry(3.6 * s, 40, 28), M('#1f9640', 0.6), x, 7.6 * s, z);
  }
  const house = (x, z, w, d, wall, roof) => {
    add(new THREE.BoxGeometry(w, 7, d), M(wall, 0.8), x, 3.5, z);
    const r = add(new THREE.CylinderGeometry(0.01, w * 0.62, 3.6, 4, 1), M(roof, 0.75), x, 8.8, z); r.rotation.y = Math.PI / 4; r.scale.z = d / w;
    for (const dx of [-w * 0.28, w * 0.28]) add(new THREE.BoxGeometry(2.4, 2.2, 0.2), M('#9fd0f0', 0.15), x + dx, 4.4, z + d / 2 + 0.05);
    add(new THREE.BoxGeometry(2.2, 3.6, 0.2), M('#e9e9e9', 0.6), x, 1.8, z + d / 2 + 0.05);
  };
  house(-22, -40, 14, 10, '#f2f2f2', '#8fd19a'); house(20, -48, 16, 11, '#cfe3f2', '#6fb5c9'); house(-2, -70, 18, 12, '#f6d7b0', '#e07b4a');
  for (const [x, z, s] of [[-80, -190, 60], [10, -230, 80], [110, -200, 70]]) { const h = add(new THREE.SphereGeometry(s, 40, 20), M('#6fc282', 0.9), x, -s * 0.55, z); h.castShadow = false; }

  const jeans = { color: '#2c446f' };
  me = makeR6(THREE, { seed: 11, skin: '#ebb88c', face: 'calm', hair: { color: '#4a3223', sweep: 0.6, locks: 160 },
    top: { color: '#c81e24', open: true, inner: '#141414', logo: true }, pants: jeans });
  leo = makeR6(THREE, { seed: 23, skin: '#e8b489', face: 'smug', hair: { color: '#8b7d70', sweep: -0.55, locks: 160 },
    top: { color: '#1c47c9', zip: true, inner: '#f2f2f2', print: true }, pants: { color: '#29406a' } });
  kids = [
    makeR6(THREE, { seed: 31, skin: '#e8b98f', face: 'shock', hair: { color: '#2a1d16', sweep: 0.2, hang: 1.6, locks: 170 },
      top: { color: '#d8d2c2', pattern: 'stripes', stripe: '#2f2e2b' }, pants: { color: '#1f2a40' } }),
    makeR6(THREE, { seed: 41, skin: '#c98e62', face: 'shock', hair: { color: '#141414', sweep: 0.3, locks: 150 },
      top: { color: '#8d8f94', pattern: 'plaid', inner: '#d9d9d9' }, pants: jeans }),
  ];
  for (const c of [me, leo, ...kids]) scene.add(c.root);
}

function cam(ctx, pos, target, fov, focus, blur) {
  const { camera } = ctx;
  camera.position.set(...pos); camera.lookAt(...target); camera.fov = fov; camera.updateProjectionMatrix();
  ctx.aimSun(new ctx.THREE.Vector3(...target)); ctx.dof(focus ?? camera.position.distanceTo(new ctx.THREE.Vector3(...target)), blur);
}
function idle(c, t, k = 1) {
  c.armL.rotation.set(0.05 * Math.sin(t * 2) * k, 0, 0.04); c.armR.rotation.set(-0.05 * Math.sin(t * 2) * k, 0, -0.04);
  c.legL.rotation.set(0, 0, 0); c.legR.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0); c.root.position.y = 0; c.root.rotation.set(0, c.root.rotation.y, 0);
}

export function update(t, ctx) {
  let cap = ''; for (const [s, w] of CAPS) if (t >= s) cap = w;
  capEl.textContent = cap;
  kids.forEach(k => (k.root.visible = false));
  if (t < 1.66) {            // 1. whispering the secret
    const k = ease(t / 1.66);
    for (const c of [me, leo]) c.root.visible = true;
    me.root.position.set(-1.45, 0, 0); me.root.rotation.y = Math.PI / 2 - 0.5; idle(me, t); me.face('calm');
    me.root.rotation.z = -0.06; me.armR.rotation.set(-1.35, 0, 0.3); me.head.rotation.set(0, 0.15, -0.08);
    leo.root.position.set(1.45, 0, 0); leo.root.rotation.y = -(Math.PI / 2 - 0.55); idle(leo, t); leo.face('smug');
    leo.head.rotation.set(0.0, -0.25, 0.1 + 0.03 * Math.sin(t * 3));
    cam(ctx, [lerp(0.3, 0, k), lerp(3.9, 4.1, k), lerp(12.5, 11, k)], [0, 3.55, 0], 38, null, 0.35);
  } else if (t < 2.86) {     // 2. Leo shouts it to everyone
    const lt = t - 1.66;
    me.root.visible = false; leo.root.visible = true;
    leo.root.position.set(0, Math.abs(Math.sin(lt * 11)) * 0.18, 0); leo.root.rotation.y = -0.2; idle(leo, t); leo.face('shout');
    leo.armL.rotation.set(-2.7 + 0.35 * Math.sin(lt * 18), 0, 0.25); leo.armR.rotation.set(-2.5 + 0.35 * Math.sin(lt * 18 + 2), 0, -0.25);
    leo.head.rotation.set(-0.12, 0.06 * Math.sin(lt * 26), 0);
    kids.forEach((c, i) => { c.root.visible = true; c.root.position.set(i ? 2.9 : -2.8, 0, i ? -10 : -8); c.root.rotation.y = i ? -0.5 : 0.45; idle(c, t); c.armL.rotation.set(-0.7, 0, 0.5); c.armR.rotation.set(-0.7, 0, -0.5); });
    const sh = 0.03 * Math.sin(lt * 47);
    cam(ctx, [0.7 + sh, 4.4, lerp(7.2, 6.4, ease(lt / 1.2))], [0, 4.2 + sh, 0], 40, null, 0.75);
  } else {                   // 3. my face when I find out
    const lt = t - 2.86, punch = ease(lt / 0.22);
    leo.root.visible = false; me.root.visible = true;
    me.root.position.set(0, 0, 0); me.root.rotation.y = 0.12; idle(me, t, 0); me.face('shock');
    me.armL.rotation.set(-0.5, 0, 0.45); me.armR.rotation.set(-0.5, 0, -0.45);
    me.head.rotation.set(-0.12, 0.04 * Math.sin(lt * 40) * (1 - Math.min(lt / 0.5, 1)), 0);
    cam(ctx, [0, lerp(6.0, 5.7, punch) - 0.1 * lt, lerp(5.6, 3.6, punch) - 0.25 * lt], [0, 4.6, 0], 40, null, 0.9);
  }
}
