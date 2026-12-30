// Draws the stone's outline shown while the 3D scene loads and writes it into views/index.html.
// Run `npm run outline` after changing public/shape.js or the hero pose in public/main.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { TAU, crack, edgeAt, face, hollow, planes, radius } from '../public/shape.js';

const POSE = [.14, -.32, .10], DIST = 2 / Math.tan(13 * Math.PI / 180);
// Hero stone in the scene's units: centre, scale and how far the halves stand apart
const VIEWS = { wide: { x: 1.376, y: 0, s: 1.38, o: .062 }, tall: { x: 0, y: .56, s: .86, o: .055 } };

const turn = ([x, y, z]) => {
  const [a, b, c] = POSE;
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
};
const onStone = p => { const l = Math.hypot(...p), u = p.map(v => v / l), r = radius(...u); return u.map(v => v * r); };

// Corners of the stone: where three of its facets meet and no other facet cuts the point off
const det = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
const corners = [];
for (let i = 0; i < planes.length; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) {
  const m = [planes[i], planes[j], planes[k]], D = det(...m); if (Math.abs(D) < 1e-6) continue;
  const p = [0, 1, 2].map(c => det(...m.map(q => q.map((v, n) => n === c ? q[3] : v))) / D);
  if (planes.every(q => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] <= q[3] + 1e-9)) corners.push({ p, on: [i, j, k] });
}
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), edges = [];
corners.forEach((a, i) => corners.slice(0, i).forEach((b, j) => { const both = a.on.filter(f => b.on.includes(f)); if (both.length === 2) edges.push({ ends: [i, j], both, len: dist(a.p, b.p) }); }));

// The pen starts at the lowest corner and spreads along the edges at one speed, so every line grows out of a drawn one
const reach = corners.map(() => Infinity); reach[corners.reduce((m, c, i) => c.p[1] < corners[m].p[1] ? i : m, 0)] = 0;
for (let n = 0; n < corners.length; n++) for (const { ends: [a, b], len } of edges) { reach[a] = Math.min(reach[a], reach[b] + len); reach[b] = Math.min(reach[b], reach[a] + len); }
for (const e of edges) if (reach[e.ends[0]] > reach[e.ends[1]]) e.ends.reverse();
const total = Math.max(...edges.map(e => reach[e.ends[0]] + e.len));

function draw({ x, y, s, o }) {
  const project = (p, side) => {
    const q = turn([p[0] + side * o, p[1], p[2]]), near = DIST / (DIST - q[2] * s);
    return [((x + q[0] * s) * near - x) / s * 100, -((y + q[1] * s) * near - y) / s * 100];
  };
  const eye = [-x, -y, DIST], facing = f => { const n = turn(planes[f]); return n[0] * eye[0] + n[1] * eye[1] + n[2] * (eye[2] - s) > 0; };
  const num = v => v.toFixed(2).replace(/^0\./, '.').replace(/\.?0+$/, '') || '0';
  const line = pts => 'M' + pts.map(p => p.map(v => v.toFixed(1).replace(/\.0$/, '')).join(' ')).join('L');
  // --s and --t: when the line starts and how long it takes, as parts of the whole drawing
  const path = (kind, pts, start, time) => `<path${kind && ` class="${kind}"`} pathLength="1" style="--s:${num(start)};--t:${num(Math.max(time, .02))}" d="${line(pts)}"/>`;
  const back = [], front = [], dots = [], inner = [], seam = [];
  for (const { ends: [i0, i1], both, len } of edges) {
    const a = corners[i0].p, b = corners[i1].p, N = 40, pts = Array.from({ length: N + 1 }, (_, i) => onStone(a.map((v, c) => v + (b[c] - v) * i / N))), half = p => p[0] >= crack(p[1], p[2]) ? 1 : -1, near = both.some(facing);
    for (let i = 0; i < N;) {
      const side = half(pts[i]); let j = i; while (j < N && half(pts[j + 1]) === side) j++;
      if (j > i) (near ? front : back).push(path(near ? '' : 'far', [i, Math.round((i + j) / 2), j].map(k => project(pts[k], side)), (reach[i0] + len * i / N) / total, len * (j - i) / N / total));
      i = j + 1;
    }
  }
  corners.forEach(({ p, on }, i) => { if (on.some(facing)) { const q = onStone(p); dots.push(`<path class="dot" style="--s:${num(reach[i] / total)}" d="${line([project(q, q[0] >= crack(q[1], q[2]) ? 1 : -1)])}h0"/>`); } });
  for (const side of [-1, 1]) {
    const at = (t, a) => project(face(t, a, side), side), N = 72;
    // The crack: its near edge is drawn boldly from top to bottom, the far one belongs to the inside
    const rim = Array.from({ length: N }, (_, i) => { const a = i / N * TAU; return { q: at(1, a), z: turn(face(1, a, side))[2] }; }), first = rim.findIndex((r, i) => r.z > 0 && rim[(i + N - 1) % N].z <= 0);
    const near = [], far = []; for (let i = 0; i <= N; i++) { const r = rim[(first + i) % N]; (r.z > 0 && i < N ? near : far).push(r.q); }
    far.unshift(near.at(-1)); if (near[0][1] > near.at(-1)[1]) near.reverse();
    seam.push(path('seam', near, .12, .68)); inner.push(path('in', far, .3, .6));
    // The hollow: rings going deeper into the half and ribs joining them, from the crack to the bottom
    for (const [k, t] of [[1, .34], [.86, .42], [.55, .5]]) inner.push(path('in', Array.from({ length: 41 }, (_, i) => at(k * hollow(i / 40 * TAU), i / 40 * TAU)), t, .5));
    for (let r = 0; r < 10; r++) { const a = (r + .5) / 10 * TAU, h = hollow(a); inner.push(path('in', [1, h, h * .97, h * .86, h * .7, h * .55, h * .3, 0].map(t => at(t, a)), .4 + r * .02, .38)); }
  }
  return [...inner, ...back, ...front, ...dots, ...seam].join('');
}

const svg = Object.entries(VIEWS).map(([name, view]) => `      <svg class="outline-${name}" viewBox="-150 -150 300 300">${draw(view)}</svg>`).join('\n');
const file = new URL('../views/index.html', import.meta.url), html = readFileSync(file, 'utf8');
const next = html.replace(/(<div class="outline"[^>]*>)[\s\S]*?(\n\s*<\/div>)/, (_, a, b) => `${a}\n${svg}${b}`);
if (next === html && !html.includes(svg)) throw new Error('views/index.html: .outline not found');
writeFileSync(file, next);
console.log(`${edges.length} edges, ${(svg.length / 1024).toFixed(1)} KB`);
