// Demo: the hero walks toward the camera, waves, then jumps.
export const duration = 6;
let hero;
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

export async function setup(ctx) {
  hero = await ctx.character('/assets/hero.glb');
}

export function update(t, { camera, caption }) {
  const walk = Math.min(t, 3);                 // walk for 3 s
  const swing = t < 3 ? Math.sin(t * 9) * 0.7 : 0;
  hero.root.position.set(0, 0, -12 + walk * 3.5);
  hero.legL.rotation.x = swing; hero.legR.rotation.x = -swing;
  hero.armL.rotation.x = -swing; hero.armR.rotation.x = swing;
  hero.root.position.y = t < 3 ? Math.abs(Math.sin(t * 9)) * 0.12 : 0;

  const w = ease((t - 3) / 0.3) - ease((t - 4.4) / 0.3);   // wave 3.0 to 4.7 s
  hero.armR.rotation.z = -w * 2.6;   // negative = outward for the right arm
  hero.armR.rotation.x = t >= 3 ? Math.sin(t * 14) * 0.35 * w : hero.armR.rotation.x;
  hero.head.rotation.z = w * 0.15;

  const j = (t - 4.8) / 0.8;                    // jump 4.8 to 5.6 s
  if (j > 0 && j < 1) { hero.root.position.y = Math.sin(j * Math.PI) * 3; hero.legL.rotation.x = hero.legR.rotation.x = -0.5; }

  camera.position.set(Math.sin(t * 0.3) * 4, 6, 14);
  camera.lookAt(0, 3.2, hero.root.position.z * 0.3);
  caption(t < 3 ? 'NEW KID' : t < 4.8 ? 'SAYS HI' : 'AND JUMPS!');
}
