// Cast line-up: eight unique characters posed together in a living room (back row standing, front row sitting).
export const duration = 3;
const CAST = [
  // back row, standing
  { n: 'dad', x: -5.6, z: -2.6, s: 1.08, face: 'grin', look: { style: 'cool', beard: '#1d1410' }, ry: 0.25 },
  { n: 'jayden', x: -1.65, z: -1.4, s: 1.0, face: 'smile', look: { style: 'blank' }, ry: 0.1 },
  { n: 'maya', x: 1.65, z: -2.6, s: 1.0, face: 'smile', look: { style: 'anime', lashes: true, iris: '#3f9be8' }, ry: -0.1 },
  { n: 'sam', x: 5.9, z: -1.4, s: 1.05, face: 'grin', look: { style: 'laugh', glasses: '#1d1d22' }, ry: -0.25 },
  // front row, sitting on the floor
  { n: 'kid', x: -5.1, z: 2.2, s: 0.85, face: 'grin', look: { style: 'laugh' }, ry: 0.3, sit: true },
  { n: 'tyler', x: -1.9, z: 3.4, s: 0.9, face: 'happy', look: { style: 'laugh' }, ry: 0.1, sit: true },
  { n: 'lily', x: 2.0, z: 2.2, s: 0.85, face: 'smile', look: { style: 'laugh', lashes: true }, ry: -0.1, sit: true },
  { n: 'max', x: 5.9, z: 3.4, s: 0.9, face: 'smile', look: { style: 'classic', freckles: '#a0522d' }, ry: -0.15, sit: true },
];
const rigs = [];

function planks(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  for (let row = 0; row < 8; row++) {
    let x = -(row * 97 % 300);
    while (x < 512) {
      const w = 220 + (x * 7 + row * 13) % 160, v = 200 + (x * 3 + row * 29) % 55;
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, row * 64, w, 64);
      g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 2;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x, row * 64 + 8 + k * 9); g.bezierCurveTo(x + w / 3, row * 64 + 4 + k * 10, x + w * 0.6, row * 64 + 14 + k * 8, x + w, row * 64 + 8 + k * 9); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, row * 64, 3, 64);
      x += w;
    }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, row * 64, 512, 3);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.anisotropy = 8; return t;
}

export async function setup(ctx) {
  const { THREE, scene } = ctx;
  ctx.look('day');
  const add = (geo, color, pos, opts = {}) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));
    m.position.set(...pos); m.receiveShadow = m.castShadow = true; scene.add(m); return m;
  };
  const floor = add(new THREE.PlaneGeometry(40, 40), '#a06c44', [0, 0, 0], { map: planks(THREE), roughness: 0.45 });
  floor.rotation.x = -Math.PI / 2;
  add(new THREE.BoxGeometry(40, 20, 0.5), '#c9df6e', [0, 10, -6.25]);            // lime-yellow wall
  add(new THREE.BoxGeometry(40, 0.7, 0.2), '#f4f1e6', [0, 0.35, -5.9]);           // skirting board
  add(new THREE.BoxGeometry(4.4, 8.4, 0.3), '#e9dcb8', [0, 4.2, -5.95]);          // door frame
  add(new THREE.BoxGeometry(3.6, 7.8, 0.3), '#f3e7a6', [0, 3.9, -5.85]);          // door
  for (const [x, y] of [[-0.8, 5.6], [0.8, 5.6], [-0.8, 2.8], [0.8, 2.8]])
    add(new THREE.BoxGeometry(1.1, 1.8, 0.1), '#e3d38c', [x, y, -5.68]);          // door panels
  add(new THREE.SphereGeometry(0.16, 16, 12), '#d4af37', [1.35, 3.6, -5.6], { metalness: 0.8, roughness: 0.3 });
  for (const [x, y, w, h, c] of [[-7.5, 7, 3, 2.2, '#5a8fd0'], [7.2, 6.4, 2.2, 2.8, '#e07a5a']]) {   // pictures
    add(new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.12), '#5a3d2a', [x, y, -5.92]);
    add(new THREE.BoxGeometry(w, h, 0.14), c, [x, y, -5.9]);
  }
  for (const c of CAST) {
    const r = await ctx.character(`/assets/${c.n}.glb`, { scale: c.s, face: c.face, ...c.look });
    r.root.position.set(c.x, c.sit ? -1.55 * c.s : 0, c.z); r.root.rotation.y = c.ry;
    if (c.sit) { r.legL.rotation.x = r.legR.rotation.x = -Math.PI / 2; r.armL.rotation.x = r.armR.rotation.x = -0.6; }
    rigs.push([r, c]);
  }
}

export function update(t, { camera, dof, caption, aimSun, THREE }) {
  rigs.forEach(([r, c], i) => {
    r.face(c.face, t);
    r.head.rotation.y = Math.sin(t * 1.3 + i) * 0.08;          // small idle head turns
    r.torso.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.02;
  });
  const k = t / duration;
  camera.fov = 34; camera.updateProjectionMatrix();
  camera.position.set(0.5 - k, 6.6, 33 - k * 2); camera.lookAt(0, 3.6, 0);
  aimSun(new THREE.Vector3(0, 2, 0)); dof(32, 0); caption('');
}
