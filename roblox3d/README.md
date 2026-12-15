# Roblox-style 3D animation workflow

Blender builds the characters, three.js animates them, and `render.cjs` records the animation to an mp4.

1. **Character (Blender):** describe its colours in a small file such as `blender/hero.json`, then
   `blender -b --python blender/character.py -- blender/hero.json assets/hero.glb`
   Each body part (Head, Torso, LeftArm, RightArm, LeftLeg, RightLeg) pivots at its joint.
2. **Animation (three.js):** write a shot in `web/shots/<name>.js` that exports `duration`, `setup(ctx)` and `update(t, ctx)`.
   `web/stage.js` provides the sky, grass, lights, shadows, `ctx.character(url)` and `ctx.caption(text)`. Copy `web/shots/demo.js` to start.
3. **Video:** `node render.cjs web/shots/<name>.js out/<name>.mp4` (vertical 1080x1920, 30 fps; `--size 1920x1080` for wide, `--snap 2.5` for a single still).

**Film look (matches the "In this town" reference channels):** `ctx.look('golden')` lighting, `ctx.dof(focus, blur)` background blur,
`rig.face('smile'|'neutral'|'worried'|'shocked'|'sad'|'angry')` expressions, `rig.walk(phase, amount)`, `ctx.captionWords(words, t, offset)` one-word captions.
Sets: `blender -b --python blender/set_street.py -- assets/street.glb`, loaded with `ctx.load(url, { scale: 2.5, set: true })` so doors, houses and cars are in proportion.
Voices: each character has its own voice and pitch in `voices.json`; write `shots/<name>/lines.json` and run
`~/claude-animation-skills/kit/.venv/bin/python -I voice.py shots/<name>` (writes `audio/vo.wav` and `audio/words.json`).
Clipping: `node render.cjs web/shots/<name>.js --check` lists any body part inside another character or a set piece. See `web/shots/sleep.js` for a full example (4 s takes about 4 minutes to record).

Needs: `apt-get install blender python3-numpy`, then `npm install` in this folder (three.js). Playwright and Chromium are already in the cloud workspace.

## Look upgrades (faces, hair, set detail)
- Faces: 14 expressions in `web/stage.js` (`FACES`), drawn 40% larger on a wider face area. Check them with
  `node render.cjs web/shots/faces.js out/f.png --size 3240x1080 --snap 0.25` (top row) or `--snap 0.75` (bottom row).
- Hair: `blender/character.py` builds one smooth shell per style (`hair_shell`), with strand texture (`"strands"`) from `stage.js`.
- Clothes: collars, cuffs, belts or waistbands, pockets, shoe soles and laces; fabric patterns via material names like `pants~jeans`.
- Sets: `stage.js` adds textures to set surfaces by material colour (`DETAIL`: grass, asphalt, paving slabs, siding,
  shingles, leaves), plus soft contact shadows (GTAO). The street has shutters, porches, chimneys, bushes, flowers,
  paths, mailboxes, driveways, glass windows with curtains, glossy cars, hydrants, bins and drains.
  A new colour in a set gets a texture by adding it to `DETAIL`.
- Alive: daytime light comes from a sky model (`Sky.js`), clouds drift, objects named `Leaf*` sway, and the car
  named `MovingCar` drives down the road (all in `alive(t)` in `stage.js`).

## Cast of unique characters
- Recipes in `blender/cast/*.json`. Options: `colors` (skin, shirt, pants, hair, shoes), `hair_style`
  (short, bob, long, curly, afro, locs, spiky, buzz, none), `hoodie`, `jacket` (colour), `graphic` (t-shirt print colour),
  `cap` (colour), `bow` (colour), `pattern` (e.g. `{"pants": "jeans", "shirt": "stripes"}`; also `plaid`).
- Build one: `blender -b --python blender/character.py -- blender/cast/maya.json assets/maya.glb`
- In a shot: `ctx.character('/assets/maya.glb', { face: 'happy', style: 'cute', lashes: true })`.
  Face `style`: `classic` (small plain eyes), `cute` (big shiny eyes), `cool` (heavy lids). Extras: `beard: '#colour'`, `glasses: '#colour'`.
- Group shot: `web/shots/cast.js` (living room, back row standing, front row sitting).
- More face styles: `anime` (big coloured eyes; `iris: '#colour'`), `laugh` (eyes close into happy arches when smiling,
  big toothy grin), `blank` (no face). Extras: `freckles: '#colour'`. Expression `grin` = wide smile with teeth.
  A `"beard": "#colour"` in a character recipe adds a 3D chin beard (pair it with `beard` in the face options).

## Making an episode (example: Episode 1 "The Yellow Door")
1. Script: `shots/episode1/lines.json` — `[{who, text, gap}]` (`gap` = pause before the line). Voices live in `voices.json`.
2. Voices + word timing: `~/claude-animation-skills/kit/.venv/bin/python -I voice.py shots/episode1`
3. Music + sound effects (made from scratch, cued from the word times): `~/claude-animation-skills/kit/.venv/bin/python -I shots/episode1/mix.py`
4. Shots: `web/shots/episode1.js` — a list of shots, each starting when a line (or word) starts. Talking: give a rig
   `who` and call `rig.act(face, t, WORDS)` each frame (mouth moves on that character's words, plus head nods and hand gestures).
   Call `rig.rest()` at the start of each frame. Living room set: `blender/set_house.py` (yellow door, stairs, couch...).
5. Check and record: `node render.cjs web/shots/episode1.js out/episode1.mp4 --check`, then without `--check`.
   About 40 seconds of video takes roughly 40 to 60 minutes to record.
