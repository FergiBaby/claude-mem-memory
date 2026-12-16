// Records a shot to mp4: node render.cjs web/shots/demo.js out/demo.mp4 [--fps 30] [--size 1080x1920] [--snap 2.5]
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const [shot, out = 'out/' + path.basename(shot, '.js') + '.mp4'] = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !(all[i - 1] || '').startsWith('--'));
const opt = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const fps = +(opt('fps') || 30), [w, h] = (opt('size') || '1080x1920').split('x').map(Number), snap = opt('snap');
const ROOT = __dirname, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.wav': 'audio/wav', '.woff2': 'font/woff2' };

const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0, async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on('pageerror', e => { console.error('page error:', e.message); process.exitCode = 1; });
    await page.goto(`http://localhost:${server.address().port}/web/index.html?shot=/${shot}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
    fs.mkdirSync(path.dirname(out), { recursive: true });
    if (snap) { await page.evaluate(t => renderAt(t), +snap); await page.screenshot({ path: out.replace(/\.mp4$/, '.png') }); return console.log('snap:', out.replace(/\.mp4$/, '.png')); }
    const frames = opt('frames') || fs.mkdtempSync(path.join(require('os').tmpdir(), 'frames-'));   // --frames dir --from a --to b: render part of the frames, no video (for parallel runs)
    const n = Math.round((await page.evaluate(() => window.duration)) * fps), au = await page.evaluate(() => window.audio);
    if (process.argv.includes('--check')) {   // step every frame, report clipping, record nothing
      const bad = {};
      for (let i = 0; i < n; i++) for (const h of await page.evaluate(t => (window.shotUpdate(t), checkClips()), i / fps)) (bad[h] ||= []).push((i / fps).toFixed(2));
      for (const [h, ts] of Object.entries(bad)) console.log(`CLIP ${h} at ${ts[0]}-${ts.at(-1)}s (${ts.length} frames)`);
      if (Object.keys(bad).length) process.exitCode = 1; else console.log('no clipping in', n, 'frames');
      return;
    }
    const from = +(opt('from') || 0), to = Math.min(+(opt('to') || n), n);
    for (let i = from; i < to; i++) {
      await page.evaluate(t => renderAt(t), i / fps);
      await page.screenshot({ path: path.join(frames, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
    if (opt('frames')) return console.log(`part done: frames ${from}-${to - 1}`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frames, '%05d.jpg'),
      ...(au ? ['-itsoffset', String(au.offset || 0), '-i', path.join(ROOT, au.file), '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-af', 'apad', '-shortest'] : []),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', out]);
    fs.rmSync(frames, { recursive: true });
    console.log(`done: ${out} (${n} frames)`);
  } finally { await browser.close(); server.close(); }
});
