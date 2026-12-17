// Classic blocky (R6-style) characters built in three.js: box body, rounded-cylinder head with a drawn face,
// layered clothes with painted photo-like fabric (denim, dyed jackets, plaid, stripes) and swept strand-clump hair.
// makeR6(THREE, opts) -> { root, head, armL, armR, legL, legR, face(name) }   (1 unit = 1 stud; faces +z)
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 7;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + rnd() * (b - a);
const P = 300;                                         // texture pixels per stud

function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d')]; }
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

// ---------- fabric painting helpers (all in canvas pixels) ----------
function speckle(g, W, H, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${a * rnd()})` : `rgba(0,0,0,${a * rnd()})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); } }
function blobs(g, W, H, n, dark, light, size) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H, r = size * (0.5 + rnd()), d = rnd() < 0.6;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, d ? `rgba(0,0,0,${dark * rnd()})` : `rgba(255,255,255,${light * rnd()})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
function crease(g, pts, w, dark = 0.3, blur = 6) {    // a soft fold: dark line with a light edge
  g.save(); g.filter = `blur(${blur}px)`; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [col, dx] of [[`rgba(255,255,255,${dark * 0.45})`, w * 0.9], [`rgba(0,0,0,${dark})`, 0]]) {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0] + dx, pts[0][1] - dx * 0.3);
    for (let i = 1; i < pts.length - 1; i += 2) g.quadraticCurveTo(pts[i][0] + dx, pts[i][1] - dx * 0.3, pts[i + 1][0] + dx, pts[i + 1][1] - dx * 0.3);
    g.stroke();
  }
  g.restore();
}
function stitch(g, pts, col = '#d4a965', w = 2.4, dash = [7, 5]) {
  g.save(); g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); g.restore();
}
function rib(g, x, y, w, h, base) {                     // ribbed knit band (cuffs, hems)
  g.fillStyle = base; g.fillRect(x, y, w, h);
  for (let i = x; i < x + w; i += 5) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(i, y, 1.6, h); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(i + 2.4, y, 1.2, h); }
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.25, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
function distress(g, W, H, n) {                           // worn spots on prints
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.7})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 4, 1 + rnd() * 3); }
  g.restore();
}

// ---------- denim (one face of a jeans leg) ----------
function denim(g, W, H, face, inner, o) {
  const base = o.color || '#2c446f';
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  if (face === 'top' || face === 'bottom') { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H); speckle(g, W, H, 800, 0.15); return; }
  const front = face === 'front', back = face === 'back';
  // fades: lighter on thighs and knees, darker towards the edges
  for (const [y, r, a] of [[0.3, 0.55, front ? 0.42 : 0.3], [0.62, 0.4, 0.25]]) {
    const gr = g.createRadialGradient(W / 2, H * y, 0, W / 2, H * y, W * r * 1.4);
    gr.addColorStop(0, `rgba(165,195,235,${a})`); gr.addColorStop(1, 'rgba(165,195,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  const ed = g.createLinearGradient(0, 0, W, 0); ed.addColorStop(0, 'rgba(5,10,30,0.4)'); ed.addColorStop(0.25, 'rgba(0,0,0,0)'); ed.addColorStop(0.75, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(5,10,30,0.4)');
  g.fillStyle = ed; g.fillRect(0, 0, W, H);
  // twill weave and slubby vertical threads
  g.lineWidth = 1;
  for (let i = -H; i < W; i += 3) { g.strokeStyle = 'rgba(255,255,255,0.05)'; g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.stroke(); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + rnd() * 0.07})`; const x = rnd() * W; g.fillRect(x, rnd() * H, 1, 6 + rnd() * 40); }
  speckle(g, W, H, 3000, 0.09);
  const inX = inner === 'left' ? 0 : W, sgn = inner === 'left' ? 1 : -1;
  if (front) {  // whiskers from the crotch, knee creases
    for (let i = 0; i < 5; i++) { const y = H * (0.18 + i * 0.035); crease(g, [[inX, y], [inX + sgn * W * 0.25, y - 6], [inX + sgn * W * (0.45 + rnd() * 0.15), y - 14 + rnd() * 6]], 5, -0.5, 3); }
    for (let i = 0; i < 3; i++) { const y = H * (0.56 + i * 0.04); crease(g, [[W * 0.1, y], [W * 0.5, y + 8], [W * 0.9, y - 4]], 7, 0.25, 4); }
  }
  // stacked folds at the ankle
  for (let i = 0; i < 6; i++) { const y = H * (0.8 + i * 0.033); crease(g, [[0, y + R(-6, 6)], [W * 0.5, y + R(-10, 10)], [W, y + R(-6, 6)]], 7, 0.35, 4); }
  const hem = g.createLinearGradient(0, H * 0.9, 0, H); hem.addColorStop(0, 'rgba(0,0,0,0)'); hem.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = hem; g.fillRect(0, 0, W, H);
  const st = '#c9a467';
  if (front) {
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, W, H * 0.075);                                     // waistband
    stitch(g, [[0, H * 0.075], [W, H * 0.075]], st); stitch(g, [[0, H * 0.012], [W, H * 0.012]], st);
    g.fillStyle = shade(base, 0.85); g.fillRect(W * 0.55 + sgn * W * 0.1, -2, W * 0.07, H * 0.1);                  // belt loop
    stitch(g, [[inX + sgn * W * 0.14, H * 0.075], [inX + sgn * W * 0.14, H * 0.27], [inX + sgn * W * 0.03, H * 0.33]], st);   // fly
    const outX = W - inX, s2 = -sgn;
    for (const d of [0, 7]) stitch(g, [[outX + s2 * W * (0.5 + d / W), H * 0.075], [outX + s2 * W * (0.42 + d / W), H * 0.17], [outX + s2 * W * (0.2 + d / W), H * 0.24], [outX, H * (0.26 + d / H)]], st);   // front pocket
    if (inner === 'left') { g.fillStyle = '#b9b9b9'; g.beginPath(); g.arc(W * 0.1, H * 0.04, 9, 0, 7); g.fill(); g.fillStyle = '#777'; g.beginPath(); g.arc(W * 0.1, H * 0.04, 4, 0, 7); g.fill(); }
  }
  if (back) {
    stitch(g, [[0, H * 0.075], [W, H * 0.075]], st);
    stitch(g, [[W - inX, H * 0.1], [inX, H * 0.16]], st); stitch(g, [[W - inX, H * 0.112], [inX, H * 0.172]], st);   // yoke
    const px = W * 0.5 - sgn * W * 0.04, pw = W * 0.6, pt = H * 0.2, pb = H * 0.42;
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.moveTo(px - pw / 2, pt); g.lineTo(px + pw / 2, pt); g.lineTo(px + pw / 2 - 6, pb - 30); g.lineTo(px, pb); g.lineTo(px - pw / 2 + 6, pb - 30); g.closePath(); g.fill();
    for (const d of [5, 12]) stitch(g, [[px - pw / 2 + d, pt + 4], [px - pw / 2 + 6 + d, pb - 30], [px, pb - d], [px + pw / 2 - 6 - d, pb - 30], [px + pw / 2 - d, pt + 4]], st);
    stitch(g, [[px - pw / 2, pt + 3], [px + pw / 2, pt + 3]], st);
    g.save(); g.setLineDash([6, 4]); g.strokeStyle = '#e8e2d2'; g.lineWidth = 3;   // decorative wave stitch
    g.beginPath(); g.moveTo(px - pw * 0.36, pt + 40); g.bezierCurveTo(px - pw * 0.15, pt + 90, px - pw * 0.05, pt + 10, px, pt + 60); g.bezierCurveTo(px + pw * 0.05, pt + 10, px + pw * 0.15, pt + 90, px + pw * 0.36, pt + 40); g.stroke(); g.restore();
  }
  if (face === 'outer') { stitch(g, [[W / 2 - 4, 0], [W / 2 - 4, H]], st); stitch(g, [[W / 2 + 4, 0], [W / 2 + 4, H]], st); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(W / 2 - 1, 0, 2, H); }
  if (face === 'inseam') stitch(g, [[W / 2, 0], [W / 2, H]], st);
}

// ---------- tops: jackets, flannels, sweaters (one face of the torso shell or a sleeve) ----------
function top(g, W, H, part, face, o) {
  const c = o.color;
  g.fillStyle = c; g.fillRect(0, 0, W, H);
  if (o.pattern === 'plaid') {
    const s = 64;
    for (let x = 0; x < W; x += s) { g.fillStyle = 'rgba(30,30,35,0.45)'; g.fillRect(x, 0, s * 0.35, H); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + s * 0.6, 0, 3, H); }
    for (let y = 0; y < H; y += s) { g.fillStyle = 'rgba(30,30,35,0.4)'; g.fillRect(0, y, W, s * 0.35); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, y + s * 0.6, W, 3); }
  }
  if (o.pattern === 'stripes') for (let y = 0; y < H; y += 54) { g.fillStyle = o.stripe || '#3b3a36'; g.fillRect(0, y, W, 27); }
  blobs(g, W, H, 8, 0.1, 0.08, W * 0.6);           // very soft, even colour variation (clean, no dirty spots)
  speckle(g, W, H, W * H / 40, 0.06);
  if (o.pattern === 'stripes' || o.pattern === 'plaid') for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.12})`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 1); }  // fuzzy knit
  if (face === 'top' || face === 'bottom') {
    if (part === 'torso' && face === 'top') { g.fillStyle = o.inner || '#111'; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.2, H * 0.3, 0, 0, 7); g.fill(); g.strokeStyle = shade(c, 0.6); g.lineWidth = 12; g.stroke(); }
    if (face === 'bottom') { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, W, H); }
    return;
  }
  if (part === 'torso') {
    if (face === 'front' || face === 'back') {
      crease(g, [[W * 0.02, H * 0.08], [W * 0.2, H * 0.4], [W * 0.35, H * 0.75]], 14, 0.3, 9);
      crease(g, [[W * 0.98, H * 0.1], [W * 0.82, H * 0.42], [W * 0.68, H * 0.72]], 14, 0.3, 9);
      crease(g, [[W * 0.15, H * 0.82], [W * 0.5, H * 0.86], [W * 0.85, H * 0.8]], 10, 0.22, 7);
    }
    if (face === 'front') {
      if (o.open) {     // open jacket: shirt underneath, zip on both edges
        const x0 = W * 0.36, x1 = W * 0.64;
        g.fillStyle = o.inner || '#111'; g.fillRect(x0, 0, x1 - x0, H * 0.88); speckle(g, W, H, 1500, 0.08);
        crease(g, [[x0 + 8, H * 0.05], [W * 0.5, H * 0.45], [x1 - 10, H * 0.8]], 8, 0.25, 6);
        g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x0 - 2, 0, 6, H); g.fillRect(x1 - 4, 0, 6, H);
        for (let y = 0; y < H * 0.88; y += 7) { g.fillStyle = '#bfbfbf'; g.fillRect(x0 - 1, y, 5, 3); g.fillRect(x1 - 4, y + 3, 5, 3); }
        g.fillStyle = shade(c, 0.75); g.beginPath(); g.moveTo(x0 - 30, 0); g.lineTo(x0 + 6, 0); g.lineTo(x0 + 6, H * 0.18); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(x1 + 30, 0); g.lineTo(x1 - 6, 0); g.lineTo(x1 - 6, H * 0.18); g.closePath(); g.fill();
      } else if (o.zip) {   // closed zip, shirt just at the neck
        g.fillStyle = o.inner || '#f2f2f2'; g.beginPath(); g.moveTo(W * 0.38, 0); g.lineTo(W * 0.62, 0); g.lineTo(W * 0.5, H * 0.12); g.closePath(); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(W / 2 - 3, H * 0.1, 6, H);
        for (let y = H * 0.1; y < H * 0.9; y += 6) { g.fillStyle = '#d0d0d0'; g.fillRect(W / 2 - 4 + (y % 12 ? 0 : 3), y, 5, 3); }
      } else if (!o.pattern) { g.fillStyle = shade(c, 0.6); g.beginPath(); g.ellipse(W / 2, 0, W * 0.2, H * 0.08, 0, 0, 7); g.fill(); }
      if (o.pattern === 'plaid') {  // open flannel over a tee
        g.fillStyle = o.inner || '#cfcfcf'; g.fillRect(W * 0.38, 0, W * 0.24, H); speckle(g, W, H, 900, 0.06);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(W * 0.38 - 4, 0, 6, H); g.fillRect(W * 0.62 - 2, 0, 6, H);
      }
      if (o.print) printArt(g, W, H, o);
    }
    if (face === 'left' || face === 'right') stitch(g, [[W / 2, 0], [W / 2, H]], 'rgba(0,0,0,0.35)', 2, [5, 4]);
    if (!o.pattern) rib(g, 0, H * 0.9, W, H * 0.1, shade(c, 0.85));
  } else {   // sleeve
    for (let i = 0; i < 3; i++) crease(g, [[0, H * (0.3 + i * 0.17)], [W * 0.5, H * (0.36 + i * 0.17)], [W, H * (0.28 + i * 0.17)]], 10, 0.3, 7);
    if (!o.pattern) rib(g, 0, H * 0.86, W, H * 0.14, shade(c, 0.85));
    else { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, H * 0.94, W, H * 0.06); }
    if (o.logo && face === 'left' && part === 'armL') { g.fillStyle = 'rgba(255,255,255,0.92)'; star(g, W * 0.5, H * 0.2, 42, 18); distress(g, W, H * 0.4, 300); }
  }
}
function star(g, x, y, r, r2, n = 5) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r2 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
// white distressed chest art: a ringed planet with sparkles on each side of the zip (original design)
function printArt(g, W, H) {
  const [c, p] = canvas(W, H);
  for (const sx of [0.26, 0.74]) {
    const x = W * sx, y = H * 0.4;
    p.strokeStyle = '#f4f4f4'; p.fillStyle = '#f4f4f4'; p.lineWidth = 9;
    p.beginPath(); p.arc(x, y, 34, 0, 7); p.stroke();
    p.save(); p.translate(x, y); p.rotate(-0.35); p.beginPath(); p.ellipse(0, 0, 92, 26, 0, 0.15 * Math.PI, 0.85 * Math.PI, true); p.stroke(); p.restore();
    star(p, x + 62, y - 58, 20, 7, 4); star(p, x - 70, y + 42, 13, 5, 4); star(p, x + 40, y + 60, 9, 4, 4);
    p.lineWidth = 3; p.strokeStyle = '#9a9a9a'; p.beginPath(); p.arc(x - 8, y + 4, 18, 0, 7); p.stroke();
  }
  distress(p, W, H, 2600);
  g.drawImage(c, 0, 0);
}

// ---------- faces: thick black drawn lines, in head units (studs), +y up ----------
const FACES = {
  calm(g, o) { dotEyes(g); if (o) return talk(g); g.lineWidth = 0.035; g.beginPath(); g.arc(0, -0.12, 0.12, -2.4, -0.7); g.stroke(); },
  neutral(g, o) { dotEyes(g); if (o) return talk(g); g.lineWidth = 0.035; g.beginPath(); g.moveTo(-0.09, -0.24); g.lineTo(0.09, -0.24); g.stroke(); },
  smile(g, o) { dotEyes(g); if (o) return grinShape(g, 0.13, 0.13); g.lineWidth = 0.035; g.beginPath(); g.arc(0, -0.1, 0.15, -2.5, -0.64); g.stroke(); },
  grin(g, o) { dotEyes(g); grinShape(g, 0.22, o ? 0.22 : 0.17); },
  determined(g, o) { dotEyes(g); brows(g, 0.05); if (o) return talk(g); g.lineWidth = 0.035; g.beginPath(); g.moveTo(-0.1, -0.24); g.quadraticCurveTo(0.03, -0.27, 0.12, -0.2); g.stroke(); },
  angry(g, o) { dotEyes(g); brows(g, 0.13); if (o) return talk(g, 0.13); g.lineWidth = 0.035; g.beginPath(); g.arc(0, -0.34, 0.13, 0.65, 2.5); g.stroke(); },
  worried(g, o) { dotEyes(g); brows(g, -0.1); sweat(g); if (o) return talk(g); g.lineWidth = 0.032; g.beginPath(); g.moveTo(-0.1, -0.24); g.bezierCurveTo(-0.04, -0.2, 0.0, -0.28, 0.05, -0.24); g.quadraticCurveTo(0.08, -0.21, 0.11, -0.25); g.stroke(); },
  scared(g, o) {
    for (const s of [-1, 1]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 0.15, 0.05, 0.09, 0.105, 0, 0, 7); g.fill(); g.lineWidth = 0.03; g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(s * 0.15, 0.04, 0.022, 0, 7); g.fill();
    }
    brows(g, -0.11); sweat(g); g.fillStyle = '#0b0b0b'; g.beginPath(); g.ellipse(0, -0.26, 0.065, o ? 0.095 : 0.065, 0, 0, 7); g.fill();
  },
  blank() {},
  smug(g) {
    for (const s of [-1, 1]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 0.17, 0.05, 0.09, 0.06, 0, 0, 7); g.fill(); g.lineWidth = 0.026; g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(s * 0.17 + 0.035, 0.03, 0.028, 0, 7); g.fill();
      g.fillStyle = g.skin; g.fillRect(s * 0.17 - 0.11, 0.06, 0.22, 0.08);                               // heavy lids
      g.lineWidth = 0.035; g.beginPath(); g.moveTo(s * 0.17 - 0.1, 0.055 + (s > 0 ? 0.01 : 0)); g.lineTo(s * 0.17 + 0.1, 0.06 - (s > 0 ? 0.0 : 0.01)); g.stroke();
      g.lineWidth = 0.022; g.beginPath(); g.moveTo(s * 0.11, 0.17); g.quadraticCurveTo(s * 0.18, s > 0 ? 0.24 : 0.19, s * 0.26, s > 0 ? 0.2 : 0.17); g.stroke();
    }
    g.lineWidth = 0.022; g.beginPath(); g.moveTo(0.0, 0.0); g.lineTo(-0.035, -0.12); g.lineTo(0.02, -0.13); g.stroke();             // nose
    g.lineWidth = 0.034; g.beginPath(); g.moveTo(-0.18, -0.22); g.quadraticCurveTo(0.02, -0.3, 0.2, -0.17); g.stroke();             // smirk
    g.lineWidth = 0.02; g.beginPath(); g.moveTo(0.19, -0.13); g.lineTo(0.22, -0.2); g.stroke();
  },
  shout(g) {
    for (const s of [-1, 1]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 0.15, 0.05, 0.065, 0.075, 0, 0, 7); g.fill(); g.lineWidth = 0.03; g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(s * 0.15, 0.05, 0.022, 0, 7); g.fill();
      g.lineWidth = 0.035; g.beginPath(); g.moveTo(s * 0.06, 0.15); g.lineTo(s * 0.21, 0.2); g.stroke();
    }
    mouthOpen(g, 0, -0.25, 0.12, 0.14);
  },
  shock(g) {
    for (const s of [-1, 1]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 0.17, 0.07, 0.135, 0.15, s * 0.15, 0, 7); g.fill(); g.lineWidth = 0.045; g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(s * 0.16, 0.05, 0.026, 0, 7); g.fill();
    }
    mouthOpen(g, 0.03, -0.27, 0.12, 0.14, -0.25);
  },
};
FACES.shocked = FACES.shock;
// sweat drop on the side of the forehead
function sweat(g) { g.save(); g.fillStyle = '#8fd3ff'; g.strokeStyle = '#2b6f9e'; g.lineWidth = 0.012; g.beginPath(); g.moveTo(0.3, 0.27); g.lineTo(0.3 + 0.03 * Math.cos(0.5), 0.13 + 0.03 * Math.sin(0.5)); g.arc(0.3, 0.13, 0.03, 0.5, Math.PI - 0.5, true); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function brows(g, k) { g.lineWidth = 0.035; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.07, 0.17 - k); g.lineTo(s * 0.22, 0.17 + k); g.stroke(); } }   // k > 0 angry, k < 0 worried
function talk(g, w = 0.085) { mouthOpen(g, 0, -0.25, w, 0.075); }
function grinShape(g, w, h) {                            // wide open grin with a row of top teeth
  g.beginPath(); g.moveTo(-w, -0.15); g.lineTo(w, -0.15); g.quadraticCurveTo(w * 0.9, -0.15 - h * 1.4, 0, -0.15 - h * 1.35); g.quadraticCurveTo(-w * 0.9, -0.15 - h * 1.4, -w, -0.15); g.closePath();
  g.fillStyle = '#0b0b0b'; g.fill(); g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(-w, -0.15 - h * 0.35, 2 * w, h * 0.35); g.restore(); g.lineWidth = 0.03; g.stroke();
}
function dotEyes(g) { g.fillStyle = '#000'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.15, 0.05, 0.038, 0.055, 0, 0, 7); g.fill(); } }
function mouthOpen(g, x, y, w, h, tilt = 0) {           // open screaming mouth with top teeth
  g.save(); g.translate(x, y); g.rotate(tilt);
  g.beginPath(); g.moveTo(-w * 0.75, h); g.quadraticCurveTo(0, h * 1.12, w * 0.75, h); g.bezierCurveTo(w * 1.25, h * 0.2, w * 1.05, -h, 0, -h); g.bezierCurveTo(-w * 1.05, -h, -w * 1.25, h * 0.2, -w * 0.75, h); g.closePath();
  g.fillStyle = '#0b0b0b'; g.fill(); g.save(); g.clip();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-w * 1.2, h * 1.2); g.lineTo(w * 1.2, h * 1.2); g.lineTo(w * 1.2, h * 0.62); g.quadraticCurveTo(0, h * 0.5, -w * 1.2, h * 0.62); g.closePath(); g.fill();
  g.restore(); g.lineWidth = 0.03; g.strokeStyle = '#000'; g.stroke(); g.restore();
}

// ---------- hair: tapered strand clumps that follow a rounded shell around the head ----------
const strandTex = THREE => {
  const [c, g] = canvas(256, 256); g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) { const x = rnd() * 256, v = 90 + rnd() * 165 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.8)`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + R(-6, 6), 85, x + R(-6, 6), 170, x, 256); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
};
function hair(THREE, o) {
  const V = THREE.Vector3, C = new V(0, 0.6, 0), A = 0.71, B = 0.74, N = 4;
  const surf = d => { const rho = Math.hypot(d.x, d.z), k = ((rho / A) ** N + (Math.abs(d.y) / B) ** N) ** (1 / N); return d.clone().divideScalar(k); };
  const dirOf = (phi, el) => new V(Math.sin(phi) * Math.cos(el), Math.sin(el), Math.cos(phi) * Math.cos(el));
  // where the hair stops: up on the forehead, over the ears at the sides, at the nape behind
  const line = phi => { const f = Math.max(Math.cos(phi), 0) ** 1.5, b = Math.max(-Math.cos(phi), 0); return 0.66 * f - 0.6 * b - 0.05 * (1 - f - b); };
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const K = 22, S = 10;
  const addLock = (pts, w0, tone) => {
    const base = pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const t = i / (pts.length - 1), p = pts[i], T = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
      const out = p.clone().sub(C).normalize(), Bn = new V().crossVectors(T, out).normalize(), Nn = new V().crossVectors(Bn, T).normalize();
      const w = w0 * (0.8 + 0.35 * Math.sin(Math.PI * Math.min(t * 1.6, 1))) * (1 - t) ** 0.75 + 0.004, th = w * 0.3;
      const shadeK = tone * (0.5 + 0.5 * Math.min(t / 0.45, 1));
      for (let k = 0; k <= S; k++) {
        const a = k / S * Math.PI * 2, off = Bn.clone().multiplyScalar(Math.cos(a) * w).addScaledVector(Nn, Math.sin(a) * th);
        pos.push(p.x + off.x, p.y + off.y, p.z + off.z);
        const n = Bn.clone().multiplyScalar(Math.cos(a)).addScaledVector(Nn, Math.sin(a) * 1.6).normalize(); nor.push(n.x, n.y, n.z);
        uv.push(k / S, t); col.push(shadeK, shadeK, shadeK);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < S; k++) {
      const a = base + i * (S + 1) + k, b = a + S + 1; idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  // styles: swept fringe (default), slick (combed back from the forehead), spiky (short pieces pointing out),
  // part (middle part with curtain bangs; add hang for long hair)
  // buzz (just a short cropped cap), curly (many short twisting curls), bowl = swept with sweep 0
  const n = o.style === 'buzz' ? 0 : o.locks || 150, sweep = o.sweep ?? 0.5, hang = o.hang || 0, style = o.style || 'swept';
  for (let L = 0; L < n; L++) {
    const phi = rnd() * Math.PI * 2, front = Math.max(Math.cos(phi), 0), p = phi > Math.PI ? phi - 2 * Math.PI : phi;
    let s = dirOf(phi + R(-0.3, 0.3), R(1.05, 1.45)).add(new V(0, 0, -0.25)).normalize();
    let ePhi = phi + sweep * front * R(0.6, 1.2) + R(-0.15, 0.15), eEl = line(phi) - R(0.0, 0.1);
    if (style === 'part') ePhi = phi + Math.sign(Math.sin(phi) || 1) * front * R(0.7, 1.1);
    if (style === 'slick' && Math.cos(phi) > -0.3) {
      s = dirOf(phi, line(phi) + R(0.02, 0.12));
      ePhi = p + Math.sign(p || 1) * R(1.7, 2.3); ePhi = Math.sign(ePhi) * Math.min(Math.abs(ePhi), Math.PI); eEl = R(-0.3, 0.1);
    }
    if (style === 'spiky' || style === 'curly') { const el = R(line(phi) + 0.15, 1.5); s = dirOf(phi, el); ePhi = phi + R(-0.2, 0.2); eEl = el - R(0.12, 0.25); }
    const e = dirOf(ePhi, eEl), layer = R(0.0, 0.07) + 0.04 * (1 - Math.abs(eEl)) + (style === 'slick' ? 0.05 : 0), pts = [];
    const s1 = s.clone(), ang = s1.angleTo(e), axis = new V().crossVectors(s1, e).normalize();
    for (let i = 0; i <= K; i++) {
      const t = i / K, d = s1.clone().applyAxisAngle(axis, ang * t);
      pts.push(C.clone().add(surf(d).multiplyScalar(1 + layer + 0.05 * Math.sin(Math.PI * t))));
    }
    const last = pts[K], dir = last.clone().sub(pts[K - 1]).normalize(), out = last.clone().sub(C).setY(0).normalize();
    if (style === 'curly') {   // short twisting curl
      const up = last.clone().sub(C).normalize().add(new V(0, 0.15, 0)).normalize(), len = R(0.12, 0.22), tw = () => new V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(0.07);
      pts.push(last.clone().addScaledVector(up, len * 0.5).add(tw()), last.clone().addScaledVector(up, len).add(tw()));
    } else if (style === 'spiky') {   // short piece that points up and out
      const up = last.clone().sub(C).normalize().add(new V(0, 0.6, 0)).normalize(), len = R(0.25, 0.45);
      pts.push(last.clone().addScaledVector(up, len * 0.5), last.clone().addScaledVector(up, len).addScaledVector(dir, 0.08));
    } else if (hang && Math.cos(phi) < 0.55) {   // long hair falls straight down past the shoulders
      const len = hang * (0.7 + 0.3 * (1 - front)) * R(0.85, 1.1);
      for (let j = 1; j <= 5; j++) pts.push(last.clone().add(new V(0, -len * j / 5, 0)).addScaledVector(out, 0.04 * j + (j > 3 ? 0.03 * (j - 3) : 0)));
    } else {
      const tip = R(0.1, 0.22) * (1 - 0.5 * front), side = new V(Math.cos(phi), 0, -Math.sin(phi)).multiplyScalar(Math.sign(sweep) * front * 0.12);   // pointed tip flicks out (sideways on the fringe)
      pts.push(last.clone().addScaledVector(dir, tip * 0.5).addScaledVector(out, 0.02).addScaledVector(side, 0.5), last.clone().addScaledVector(dir, tip).addScaledVector(out, R(0.03, 0.08)).add(side));
    }
    addLock(pts, style === 'spiky' || style === 'curly' ? R(0.2, 0.3) : R(0.17, 0.27), R(0.8, 1.15));
  }
  // under-cap so no scalp shows between clumps
  const cap = [], capN = [], capUV = [], capI = [], CP = 64, CE = 12;
  for (let i = 0; i <= CP; i++) {
    const phi = i / CP * Math.PI * 2, el0 = line(phi) + 0.06;
    for (let j = 0; j <= CE; j++) {
      const el = el0 + (Math.PI / 2 - el0) * j / CE, p = C.clone().add(surf(dirOf(phi, el)).multiplyScalar(1.0));
      cap.push(p.x, p.y, p.z); const nn = p.clone().sub(C).normalize(); capN.push(nn.x, nn.y, nn.z); capUV.push(i / CP * 6, j / CE);
    }
  }
  for (let i = 0; i < CP; i++) for (let j = 0; j < CE; j++) { const a = i * (CE + 1) + j, b = a + CE + 1; capI.push(a, a + 1, b, a + 1, b + 1, b); }
  const map = strandTex(THREE);
  // a degenerate clump can produce NaN, which turns into a black box after the glow/blur passes: replace with safe values
  const bad = pos.reduce((n, v) => n + !Number.isFinite(v), 0) + nor.reduce((n, v) => n + !Number.isFinite(v), 0);
  for (let i = 0; i < pos.length; i++) { if (!Number.isFinite(pos[i])) pos[i] = i % 3 === 1 ? C.y : 0; if (!Number.isFinite(nor[i])) nor[i] = i % 3 === 1 ? 1 : 0; }
  if (bad) console.log('hair: fixed', bad, 'bad values');
  const g1 = new THREE.BufferGeometry();
  g1.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g1.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g1.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g1.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g1.setIndex(idx);
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(capN, 3));
  g2.setAttribute('uv', new THREE.Float32BufferAttribute(capUV, 2)); g2.setIndex(capI);
  const m1 = new THREE.MeshPhysicalMaterial({ color: o.color, map, roughness: 0.42, vertexColors: true, side: THREE.DoubleSide,
    sheen: 0.5, sheenRoughness: 0.45, sheenColor: shade(o.color, 1.6) });   // stretched highlight along the strands
  const m2 = new THREE.MeshStandardMaterial({ color: shade(o.color, style === 'buzz' ? 0.85 : 0.55), map, roughness: 0.7 });
  const grp = new THREE.Group(); const a = new THREE.Mesh(g1, m1), b = new THREE.Mesh(g2, m2);
  a.castShadow = b.castShadow = true; grp.add(a, b); return grp;
}

// ---------- the body ----------
function boxTex(THREE, w, h, d, paint) {    // one canvas per face: order +x, -x, +y, -y, +z, -z
  const faces = [['right', d, h], ['left', d, h], ['top', w, d], ['bottom', w, d], ['front', w, h], ['back', w, h]];
  return faces.map(([f, fw, fh]) => {
    const [c, g] = canvas(fw * P, fh * P); paint(g, c.width, c.height, f);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, bumpMap: t, bumpScale: 0.6 });   // seams, ribs and folds catch the light
  });
}
function part(THREE, w, h, d, mats, r = 0.06) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mats); m.castShadow = m.receiveShadow = true; return m; }

export function makeR6(THREE, o) {
  seed = o.seed || 7;
  const skin = o.skin || '#f3cba5', skinM = new THREE.MeshPhysicalMaterial({ color: skin, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45 });
  const root = new THREE.Group();
  {   // soft contact shadow where the feet meet the ground
    const [c, g] = canvas(256, 256), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.name = 'contact'; m.userData.decal = true;   // not a body part for the clipping check
     m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.renderOrder = -1; root.add(m);
  }
  // torso (the top layer is the body: jackets hang a little lower over the jeans)
  const torso = part(THREE, 2.1, 2.1, 1.1, boxTex(THREE, 2.1, 2.1, 1.1, (g, W, H, f) => top(g, W, H, 'torso', f, o.top)), 0.08);
  const upper = new THREE.Group(); upper.position.y = 2; root.add(upper);
  torso.position.y = 0.97; upper.add(torso);
  const limb = (x, y, kind) => {
    const pivot = new THREE.Group(); pivot.position.set(x, kind === 'arm' ? y - 2 : y, 0); (kind === 'arm' ? upper : root).add(pivot);
    if (kind === 'arm') {
      const arm = part(THREE, 1, 2, 1, skinM); arm.position.y = -0.5; pivot.add(arm);
      const nm = x > 0 ? 'armL' : 'armR';
      const sl = part(THREE, 1.1, 1.72, 1.1, boxTex(THREE, 1.1, 1.72, 1.1, (g, W, H, f) => top(g, W, H, nm, f, o.top)), 0.08); sl.position.y = -0.27; pivot.add(sl);
    } else {
      const inner = x > 0 ? 'left' : 'right';   // which canvas edge (front face) is the inside of the leg
      const leg = part(THREE, 1, 2, 1, boxTex(THREE, 1, 2, 1, (g, W, H, f) => {
        const face = f === 'front' ? 'front' : f === 'back' ? 'back' : f === 'top' || f === 'bottom' ? f : (f === 'right') === (x > 0) ? 'outer' : 'inseam';
        denim(g, W, H, face, f === 'back' ? (inner === 'left' ? 'right' : 'left') : inner, o.pants || {});
      }), 0.05);
      leg.position.y = -1; pivot.add(leg);
    }
    return pivot;
  };
  const armL = limb(1.56, 3.5, 'arm'), armR = limb(-1.56, 3.5, 'arm'), legL = limb(0.5, 2, 'leg'), legR = limb(-0.5, 2, 'leg');
  // head: rounded cylinder; the face is drawn onto its texture
  const r = 0.64, hh = 1.25, rr = 0.24, prof = [], steps = 40;
  const segs = [[r - rr, 0, 'flatB'], [Math.PI / 2 * rr, 0, 'arcB'], [hh - 2 * rr, 0, 'side'], [Math.PI / 2 * rr, 0, 'arcT'], [r - rr, 0, 'flatT']];
  const Lp = segs.reduce((s, q) => s + q[0], 0);
  for (let i = 0; i <= steps; i++) {
    let s = i / steps * Lp, x, y;
    if (s <= r - rr) { x = s; y = 0; }
    else if ((s -= r - rr) <= Math.PI / 2 * rr) { const a = -Math.PI / 2 + s / rr; x = r - rr + Math.cos(a) * rr; y = rr + Math.sin(a) * rr; }
    else if ((s -= Math.PI / 2 * rr) <= hh - 2 * rr) { x = r; y = rr + s; }
    else if ((s -= hh - 2 * rr) <= Math.PI / 2 * rr) { const a = s / rr; x = r - rr + Math.cos(a) * rr; y = hh - rr + Math.sin(a) * rr; }
    else { s -= Math.PI / 2 * rr; x = r - rr - s; y = hh; }
    prof.push(new THREE.Vector2(Math.max(x, 0.0001), y));
  }
  const headGeo = new THREE.LatheGeometry(prof, 72, Math.PI);   // front (+z) lands in the middle of the texture
  const HW = 2048, HH = Math.round(HW * Lp / (2 * Math.PI * r)), [hc, hg] = canvas(HW, HH);
  const headTex = new THREE.CanvasTexture(hc); headTex.colorSpace = THREE.SRGBColorSpace; headTex.anisotropy = 8;
  const headM = new THREE.MeshPhysicalMaterial({ map: headTex, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45 });
  const headMesh = new THREE.Mesh(headGeo, headM); headMesh.castShadow = true;
  const head = new THREE.Group(); head.position.y = 2.0; head.add(headMesh); upper.add(head);
  if (o.hair) head.add(hair(THREE, o.hair));
  const pxPer = HW / (2 * Math.PI * r), eyeY = 0.6;                // face centre height on the head
  const vAt = y => (r - rr + Math.PI / 2 * rr + (y - rr)) / Lp;      // texture v for a height on the straight side
  let cur = '';
  const face = (name, open = 0) => {
    if (name + open === cur) return; cur = name + open;
    hg.setTransform(1, 0, 0, 1, 0, 0); hg.fillStyle = skin; hg.fillRect(0, 0, HW, HH);
    hg.setTransform(pxPer, 0, 0, -pxPer, HW / 2, HH * (1 - vAt(eyeY)));
    hg.skin = skin; hg.strokeStyle = '#000'; hg.fillStyle = '#000'; hg.lineCap = 'round'; hg.lineJoin = 'round';
    FACES[name](hg, open); headTex.needsUpdate = true;
  };
  face(o.face || 'calm');
  const rig = { root, torso: upper, head, armL, armR, legL, legR, face, gestures: 1, who: '' };
  // rest(): every joint back to neutral (call each frame, then pose on top)
  const contact = root.getObjectByName('contact');
  rig.rest = () => { for (const k of ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) rig[k].rotation.set(0, 0, 0); upper.position.y = 2; upper.scale.set(1, 1, 1); head.scale.set(1, 1, 1); contact.position.y = 0.015; };
  const hop = h => { root.position.y += h; contact.position.y -= h / root.scale.y; };   // lift the body, keep its shadow on the floor
  // big cartoon body language per expression, weighted by k (0..1) so a new pose blends in over the old one
  const pose = (name, k, t) => {
    if (k <= 0) return;
    const tr = Math.sin(t * 47) * 0.035;   // tremble
    switch (name) {
      case 'angry': upper.rotation.x += 0.2 * k; head.rotation.x -= 0.12 * k; armL.rotation.z += 0.3 * k; armR.rotation.z -= 0.3 * k; armL.rotation.x -= 0.25 * k; armR.rotation.x -= 0.25 * k; head.rotation.y += 0.08 * k * Math.sin(t * 9); break;
      case 'shout': upper.rotation.x += 0.24 * k; head.rotation.x -= 0.2 * k; armL.rotation.set(armL.rotation.x + 0.5 * k, 0, 0.45 * k); armR.rotation.set(armR.rotation.x + 0.5 * k, 0, -0.45 * k); break;
      case 'scared': upper.position.y -= 0.18 * k; upper.rotation.x += 0.1 * k; upper.rotation.z += tr * k; head.rotation.z -= tr * k;
        armL.rotation.x -= 1.5 * k; armR.rotation.x -= 1.5 * k; armL.rotation.z -= 0.22 * k; armR.rotation.z += 0.22 * k;
        legL.rotation.z += 0.08 * k; legR.rotation.z -= 0.08 * k; break;
      case 'shock': case 'shocked': upper.rotation.x -= 0.22 * k; head.rotation.x -= 0.15 * k; upper.rotation.z += tr * 0.6 * k;
        armL.rotation.x -= 2.6 * k; armR.rotation.x -= 2.6 * k; armL.rotation.z += 0.35 * k; armR.rotation.z -= 0.35 * k; break;
      case 'grin': k *= rig.gestures; hop(0.12 * k * Math.abs(Math.sin(t * 6.5))); upper.rotation.z += 0.05 * k * Math.sin(t * 6.5); head.rotation.z -= 0.08 * k * Math.sin(t * 6.5); break;
      case 'smile': head.rotation.z += 0.08 * k * Math.sin(t * 2.5); upper.rotation.z += 0.03 * k * Math.sin(t * 2.5); break;
      case 'worried': head.rotation.z += 0.18 * k; head.rotation.x += 0.1 * k; upper.rotation.x += 0.08 * k;
        armL.rotation.x -= 0.75 * k; armR.rotation.x -= 0.75 * k; armL.rotation.z -= 0.28 * k; armR.rotation.z += 0.28 * k; break;
      case 'determined': upper.rotation.x -= 0.08 * k; head.rotation.x += 0.05 * k; armR.rotation.x -= 1.1 * k; armR.rotation.z += 0.2 * k; armL.rotation.z += 0.18 * k; break;
      case 'smug': upper.rotation.x -= 0.1 * k; head.rotation.z += 0.15 * k; head.rotation.x -= 0.08 * k; armL.rotation.z += 0.12 * k; armR.rotation.z -= 0.12 * k; break;
    }
  };
  // act(face, t, words): expression + body pose, a pop when the expression changes, mouth on this character's own words (rig.who), talking gestures
  const sd = (o.seed || 7) * 1.37;
  let lastName = '', prevName = '', changeT = -9, lastT = -9;
  rig.act = (name, t, words = []) => {
    if (name !== lastName) {   // only pop when frames run on; a render part starting mid-shot just takes the pose
      const live = t - lastT > 0 && t - lastT < 0.1;
      prevName = live ? lastName : ''; changeT = live ? t : -9; lastName = name;
    }
    lastT = t;
    let flap = 0, d = 9;
    for (const w of words) if (w.who === rig.who) {
      d = Math.min(d, t < w.s ? w.s - t : t > w.e ? t - w.e : 0);
      if (t >= w.s && t <= w.e) { const n = Math.max(1, Math.round(w.w.replace(/[^a-z]/gi, '').length / 3)); flap = Math.abs(Math.sin(Math.PI * n * (t - w.s) / Math.max(w.e - w.s, 0.05))); }
    }
    face(name, flap > 0.35 ? 1 : 0);
    const u = Math.min(1, (t - changeT) / 0.3), e = 1 - (1 - u) ** 3;   // blend into the new pose
    const pop = u < 1 ? Math.sin(u * Math.PI) : 0;                     // squash-and-stretch pop
    head.scale.set(1 + 0.12 * pop, 1 + 0.18 * pop, 1 + 0.12 * pop);
    if (pop && /shock|scared/.test(name)) hop(0.45 * pop);              // jump-scare
    pose(prevName, 1 - e, t); pose(name, e, t);
    const b = Math.sin(t * 2.2 + sd);   // breathing, always
    upper.scale.y = 1 + 0.01 * b; rig.head.rotation.x += 0.02 * b;
    const env = Math.max(0, 1 - d / 0.4) ** 2 * rig.gestures;   // talking gestures ease in and out around each line
    if (!env) return;
    rig.head.rotation.x += env * 0.11 * Math.sin(t * 8.5);
    rig.head.rotation.y += env * 0.16 * Math.sin(t * 1.9 + sd);
    upper.rotation.y += env * 0.1 * Math.sin(t * 1.4 + sd);
    upper.rotation.x += env * 0.04 * Math.sin(t * 4.2 + sd);
    armR.rotation.x -= env * (0.8 + 0.55 * Math.sin(t * 3.3 + sd));
    armR.rotation.z -= env * 0.2 * (1 + Math.sin(t * 2.1));
    armL.rotation.x -= env * 0.35 * (1 + Math.sin(t * 2.7 + sd));
    armL.rotation.z += env * 0.1 * (1 + Math.sin(t * 1.7));
  };
  // walk(phase, amount): legs and arms swing, body bobs and sways
  rig.walk = (phase, amt = 1) => {
    const w = Math.sin(phase) * 0.8 * amt;
    legL.rotation.x = w; legR.rotation.x = -w; armL.rotation.x = -w * 0.9; armR.rotation.x = w * 0.9;
    upper.rotation.y += Math.sin(phase) * 0.08 * amt; upper.rotation.z += Math.sin(phase) * 0.03 * amt;
    hop(Math.abs(Math.cos(phase)) * 0.16 * amt);   // callers set the position each frame first
  };
  return rig;
}
