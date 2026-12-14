# Roblox-style 3D animation workflow

Blender builds the characters, three.js animates them, and `render.cjs` records the animation to an mp4.

1. **Character (Blender):** describe its colours in a small file such as `blender/hero.json`, then
   `blender -b --python blender/character.py -- blender/hero.json assets/hero.glb`
   Each body part (Head, Torso, LeftArm, RightArm, LeftLeg, RightLeg) pivots at its joint.
2. **Animation (three.js):** write a shot in `web/shots/<name>.js` that exports `duration`, `setup(ctx)` and `update(t, ctx)`.
   `web/stage.js` provides the sky, grass, lights, shadows, `ctx.character(url)` and `ctx.caption(text)`. Copy `web/shots/demo.js` to start.
3. **Video:** `node render.cjs web/shots/<name>.js out/<name>.mp4` (vertical 1080x1920, 30 fps; `--size 1920x1080` for wide, `--snap 2.5` for a single still).

Needs: `apt-get install blender python3-numpy`, then `npm install` in this folder (three.js). Playwright and Chromium are already in the cloud workspace.
