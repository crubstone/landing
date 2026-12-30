// The stone's form as plain maths. main.js builds the 3D meshes from it.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * (3 - 2 * t), TAU = Math.PI * 2;
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const unit = (...v) => { const l = Math.hypot(...v); return v.map(c => c / l); };

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k);
  const row = (b, c) => mix(hash(i, b, c), hash(i + 1, b, c), u);
  return mix(mix(row(j, k), row(j + 1, k), v), mix(row(j, k + 1), row(j + 1, k + 1), v), w) * 2 - 1;
}
const rand = rng(23);
const planes = [];
for (let i = 0; i < 24; i++) {
  const y = 1 - 2 * (i + .5) / 24, a = i * 2.39996 + rand() * .5, q = Math.sqrt(1 - y * y);
  const n = unit(q * Math.cos(a) + (rand() - .5) * .45, y + (rand() - .5) * .45, q * Math.sin(a) + (rand() - .5) * .45);
  planes.push([...n, (.80 + rand() * .15) * Math.hypot(n[0] * .98, n[1] * 1.14, n[2] * .98)]);
}
export function radius(x, y, z) {
  let sum = 0;
  for (const [a, b, c, d] of planes) { const k = a * x + b * y + c * z; if (k > .2) sum += Math.exp(-30 * d / k); }
  return -Math.log(sum) / 30 + noise(x * 2.6 + 5, y * 2.6, z * 2.6) * .035 + noise(x * 7, y * 7 + 4, z * 7) * .014 + noise(x * 19, y * 19, z * 19 + 8) * .005;
}
export const crack = (y, z) => noise(y * 1.5 + 2, z * 1.5, 1) * .10 + noise(y * 4.2, z * 4.2, 6) * .035 + noise(y * 12, z * 12, 9) * .010;

export const SEG = 220;
const edge = [];
for (let i = 0; i < SEG; i++) {
  const c = Math.cos(i / SEG * TAU), s = Math.sin(i / SEG * TAU); let lo = .2, hi = 1.6;
  for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2, x = crack(m * c, m * s), l = Math.hypot(x, m); if (l < radius(x / l, m * c / l, m * s / l)) lo = m; else hi = m; }
  edge.push(lo);
}
const edgeAt = a => { const f = ((a / TAU % 1) + 1) % 1 * SEG, i = Math.floor(f); return mix(edge[i % SEG], edge[(i + 1) % SEG], f - i); };
export const hollow = a => .70 + .07 * noise(Math.cos(a) * 1.6 + 4, Math.sin(a) * 1.6, 3) + .025 * noise(Math.cos(a) * 5, Math.sin(a) * 5, 5);
export function face(t, a, side) {
  const r = t * edgeAt(a), y = r * Math.cos(a), z = r * Math.sin(a), k = t / hollow(a);
  const deep = k < 1 ? .46 * Math.pow(1 - k * k, .62) * (1 + .16 * noise(y * 5, z * 5, 12)) : 0;
  return [crack(y, z) + side * deep, y, z];
}

// The hollow from outside: how far it reaches in a given direction
export const hub = (x, y, z) => 1 / Math.hypot(x / .46, y / .68, z / .68);

// The pieces of rock a half grows from: spots on it, each piece being whatever lies nearest to its spot
export const PIECES = { wide: 260, tall: 150 };
export function pieces(side, count) {
  const r = rng(side + 40), out = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * (i + .5) / count, a = i * 2.39996, q = Math.sqrt(1 - y * y), j = () => (r() - .5) * 2.2 / Math.sqrt(count);
    const s = unit(q * Math.cos(a) + j(), y + j(), q * Math.sin(a) + j()); if (s[0] * side >= .05) out.push({ s, late: r() });
  }
  return out;
}

const minus = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const CRYSTALS = { wide: 640, tall: 420 };
// Crystals lining the hollow: root p, direction n, length l, width w, turn about its own axis, place a around the rim
export function crystals(side, count) {
  const r = rng(side + 9);
  return Array.from({ length: count }, () => {
    const a = r() * TAU, h = hollow(a), t = Math.sqrt(r()) * .985 * h, p = face(t, a, side);
    let n = unit(...cross(minus(face(Math.min(t + .012, h * .99), a, side), p), minus(face(t, a + .03, side), p))); if (n[0] * side > 0) n = n.map(v => -v);
    n[0] -= side * .35; n = unit(...n.map(v => v + (r() - .5) * .75));
    const room = Math.abs(p[0] - crack(p[1], p[2])) + .03, big = r() < .14 ? 1.7 : 1, l = Math.min((.10 + .26 * r() * r()) * big, room / Math.max(.3, -n[0] * side) * .96, .4);
    return { p, n, l, w: Math.min(l * (.13 + .13 * r()), .062), turn: r() * TAU, a, hue: r() };
  });
}
