// "In this town, nobody is allowed to sleep." Sample in the style of the reference channels.
// The street set is scaled 2.5x so doors, houses, cars and trees are in proportion to the characters.
export const duration = 4.2;
export const audio = { file: 'shots/sleep/audio/vo.wav', offset: 0 };
const SET = 2.5, WALK = 2.6;          // units per second
const STRIDE = 4.1;                    // distance per full leg cycle, so feet don't slide
const PAVE = 0.22 * SET + 0.005;       // sidewalk top
let bro, sis, words, THREE;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export async function setup(ctx) {
  THREE = ctx.THREE;
  ctx.look('golden');
  await ctx.load('/assets/street.glb', { scale: SET, set: true });
  bro = await ctx.character('/assets/hero.glb', { scale: 1 });
  sis = await ctx.character('/assets/sister.glb', { scale: 0.92, lashes: true });
  words = await (await fetch('/shots/sleep/audio/words.json')).json();
}

// distance walked by time t: constant speed, easing to a stop over the last 0.45 s before `stop`
function walked(t, stop) {
  if (t < stop - 0.45) return t * WALK;
  const u = Math.min(t - (stop - 0.45), 0.45);
  return (stop - 0.45) * WALK + WALK * (u - u * u / 0.9);
}

function place(t) {
  const STOP = 2.45;
  const d = walked(t, STOP), z = -14 + d;
  bro.root.position.set(15.2, PAVE, z);
  sis.root.position.set(19.5, PAVE, z - 0.8);
  const amt = 1 - ease((t - (STOP - 0.45)) / 0.45);
  const phase = (d / STRIDE) * Math.PI * 2;
  bro.walk(phase, amt); sis.walk(phase + Math.PI, amt);
}

export function update(t, ctx) {
  const { camera, dof, aimSun } = ctx;
  ctx.captionWords(words, t);
  place(t);
  // brother gets sleepier: yawn, droopy eyes, then eyes shut on "eyes"
  bro.face(t < 1.6 ? 'smile' : t < 2.15 ? 'yawn' : t < 3.35 ? 'sleepy' : 'asleep', t);
  bro.head.rotation.x = 0.22 * ease((t - 2.9) / 0.9);                    // head slowly nods forward
  sis.face(t < 2.3 ? 'smile' : 'worried', t);
  sis.head.rotation.y = -0.45 * ease((t - 1.75) / 0.3);                  // she glances at her yawning brother

  if (t < 2.3) {                                    // SHOT 1: drone glides down onto the street
    const k = ease(t / 2.3);
    camera.fov = lerp(64, 50, k); camera.updateProjectionMatrix();        // wide-angle establishing shot
    camera.position.set(lerp(9, 11, k), lerp(24, 9.5, k), lerp(16, 8, k));
    const look = new THREE.Vector3(lerp(10, 16.8, k), lerp(0, 3.2, k), lerp(-55, -12, k));
    camera.lookAt(look);
    dof(camera.position.distanceTo(bro.root.position), 0.1);
    aimSun(look);
  } else {                                          // SHOT 2: close-up on the sleepy brother
    const k = ease((t - 2.3) / 1.9);
    camera.fov = 34; camera.updateProjectionMatrix();
    const head = new THREE.Vector3(); bro.head.getWorldPosition(head); head.y += 0.6;
    camera.position.set(head.x - lerp(2.0, 1.6, k), head.y + 0.9, head.z + lerp(6.6, 5.5, k));
    camera.lookAt(head.x + 0.1, head.y - 0.45, head.z);
    dof(camera.position.distanceTo(head), 1);
    aimSun(head);
  }
}
