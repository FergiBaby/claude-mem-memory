// Test sheet: both characters showing a few expressions side by side (no set).
export const duration = 1;
let rigs = [];
const SHOW = ['smile', 'happy', 'worried', 'shocked', 'crying', 'angry'];
export async function setup(ctx) {
  ctx.look('day');
  for (let i = 0; i < SHOW.length; i++) {
    const r = await ctx.character(i % 2 ? '/assets/sister.glb' : '/assets/hero.glb', { lashes: i % 2 === 1 });
    r.root.position.set((i % 3 - 1) * 4.4, -3.5 - Math.floor(i / 3) * 6.2, 0);
    r.face(SHOW[i], 0); rigs.push(r);
  }
}
export function update(t, { camera, dof, caption }) {
  rigs.forEach((r, i) => r.face(SHOW[i], t));
  // t<0.5 frames the top row's heads, otherwise the bottom row (render at 3240x1080)
  const y = 0.9 - (t < 0.5 ? 0 : 6.2);
  camera.fov = 30; camera.updateProjectionMatrix();
  camera.position.set(0, y + 0.3, 8.6); camera.lookAt(0, y, 0); dof(8.6, 0); caption('');
}
