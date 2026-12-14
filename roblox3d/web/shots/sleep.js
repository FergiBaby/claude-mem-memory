// "In this town, nobody is allowed to sleep." 4 s sample in the style of the reference channels.
export const duration = 4;
export const audio = { file: 'shots/sleep/audio/vo_kokoro.wav', offset: 0.25 };
const OFF = audio.offset;
let bro, sis, words, THREE;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup(ctx) {
  THREE = ctx.THREE;
  ctx.look('golden');
  await ctx.load('/assets/street.glb');
  bro = await ctx.character('/assets/hero.glb', { scale: 0.8, face: 'smile' });
  sis = await ctx.character('/assets/sister.glb', { scale: 0.72, face: 'smile' });
  words = await (await fetch('/shots/sleep/audio/vo_kokoro.words.json')).json();
}

function walkers(t, stopAt) {
  const tw = Math.min(t, stopAt);
  const z = -4 + tw * 2.2;
  bro.root.position.set(6.0, 0.22, z);
  sis.root.position.set(7.9, 0.22, z - 0.5);
  const amt = t < stopAt ? 1 : Math.max(0, 1 - (t - stopAt) / 0.25);
  bro.walk(t * 7.2, amt); sis.walk(t * 7.2 + 1.3, amt);
}

export function update(t, ctx) {
  const { camera, dof, aimSun } = ctx;
  ctx.captionWords(words, t, OFF);
  if (t < 2.2) {                                    // SHOT 1: drone glides down onto the street
    walkers(t, 99);
    bro.face('smile'); sis.face('smile');
    const k = ease(t / 2.2);
    camera.position.set(lerp(5.2, 6.4, k), lerp(8.5, 4.0, k), lerp(15, 10.5, k));
    const look = V(6.95, lerp(1.2, 2.4, k), lerp(-6, -1.5, k));
    camera.lookAt(look);
    dof(camera.position.distanceTo(bro.root.position), 0.12);
    aimSun(look);
  } else {                                          // SHOT 2: close-up on the sister
    walkers(t, 2.2);
    const s = t - 2.2, k = ease(s / 1.8);
    const head = new THREE.Vector3(); sis.head.getWorldPosition(head); head.y += 0.45;
    camera.position.set(head.x + lerp(1.1, 0.85, k), head.y + 0.05, head.z + lerp(3.8, 3.1, k));
    camera.lookAt(head.x + 0.05, head.y, head.z);
    dof(camera.position.distanceTo(head), 1);
    const turn = ease((t - (3.0 + 0)) / 0.25) - ease((t - 3.45) / 0.2);    // glance at her brother, then back
    sis.head.rotation.y = -0.55 * turn;
    sis.face(t < 3.45 ? 'worried' : 'shocked');
    bro.face('neutral');
    aimSun(head);
  }
}
