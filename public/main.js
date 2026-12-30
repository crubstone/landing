import { SEG, TAU, clamp, crack, face, hollow, mix, noise, radius, rng, smooth } from './shape.js';

let T; // three.js, loaded in start(): the page must work and the outline must stand in place before it arrives

const root = document.documentElement, body = document.body;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');


const REST = 4000, life = { at: 0, start: null };
function wake() { life.at = performance.now(); life.start?.(); }
for (const e of ['pointermove', 'pointerdown', 'keydown', 'input', 'scroll', 'focusin']) addEventListener(e, wake, { passive: true });

const pins = $$('[data-fade]'), scenes = $$('[data-scene]'), items = $$('.services li'), links = $$('header nav a[href^="#"]');
let active = -1, night = 0;
const LIGHT = [233, 236, 241], DARK = [11, 13, 17], themeMeta = $('meta[name=theme-color]');
const isDark = el => el.dataset.tone === 'dark' ? 1 : 0;
const trip = { on: false, e: 0, to: 0, text: 1, night: 0, tone: 0, from: null };
const menu = { on: false, e: 0, raf: 0 };
let base = 0;
function onScroll() {
  const vh = innerHeight, now = scenes.findLast(el => el.getBoundingClientRect().top <= vh * .63) ?? scenes[0];
  base = trip.on ? mix(trip.night, trip.tone, trip.e)
    : scenes.reduce((v, el, i) => i ? mix(v, isDark(el), clamp((.76 - el.getBoundingClientRect().top / vh) / .26)) : v, isDark(scenes[0]));
  night = mix(base, 1, menu.e);
  body.dataset.tone = trip.on || menu.e ? (night > .5 ? 'dark' : 'light') : now.dataset.tone;
  const paint = `rgb(${LIGHT.map((v, i) => Math.round(mix(v, DARK[i], night)))})`;
  root.style.backgroundColor = paint; root.style.setProperty('--paint', paint); themeMeta.content = paint;
  const here = trip.on ? scenes[stage] : now;
  for (const a of links) a.hash === `#${here.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  for (const el of pins) {
    const r = el.closest('[data-scene]').getBoundingClientRect(), first = el.closest('.hero'), last = el.closest('.contact');
    const h = Math.min(vh, r.height), enter = first ? 1 : clamp((h * .22 - r.top) / (h * .2)), leave = last ? 1 : clamp((r.bottom - h * .88) / (h * .11));
    el.style.opacity = (Math.min(enter, leave) * trip.text).toFixed(3);
  }
}

items.forEach((el, i) => {
  el.addEventListener('pointerenter', () => { active = i; el.classList.add('on'); });
  el.addEventListener('pointerleave', () => { active = -1; el.classList.remove('on'); });
});

const STEP = 1050, JUMP = 1500;
const touchOnly = matchMedia('(pointer: coarse) and (hover: none)');
const typing = () => touchOnly.matches && document.activeElement?.matches('input, textarea');
const wave = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const nearest = () => { const line = scrollY + innerHeight * .5; return Math.max(0, scenes.findLastIndex(el => el.offsetTop <= line)); };
let stage = nearest(), glide = 0;
const bounds = i => { const max = root.scrollHeight - innerHeight, a = Math.min(scenes[i].offsetTop, max); return [a, Math.max(a, Math.min(max, scenes[i].offsetTop + scenes[i].offsetHeight - innerHeight))]; };

function animate(ms, tick, done) {
  cancelAnimationFrame(glide); const t0 = performance.now();
  const step = now => {
    const t = clamp((now - t0) / ms); tick(t); wake();
    if (t < 1) { glide = requestAnimationFrame(step); return; }
    glide = 0; done?.();
  };
  glide = requestAnimationFrame(step);
}
function slide(to, ms = STEP) {
  if (calm.matches) { scrollTo(0, to); return; }
  const from = scrollY; if (Math.abs(to - from) < 1) return;
  animate(ms, t => { scrollTo(0, mix(from, to, wave(t))); onScroll(); }, tidy);
}
function go(i, end = false) {
  i = clamp(i, 0, scenes.length - 1); const far = Math.abs(i - stage) > 1, [a, b] = bounds(i), to = end ? b : a;
  stage = i;
  if (!far || calm.matches) { slide(to); return; }
  Object.assign(trip, { on: true, e: 0, to, night: base, from: null, tone: isDark(scenes[i]) }); let moved = false;
  animate(JUMP, t => {
    trip.e = wave(t); trip.text = t < .3 ? 1 - t / .3 : clamp((t - .55) / .4);
    if (!moved && t >= .3) { moved = true; scrollTo(0, to); }
    onScroll();
  }, () => { trip.on = false; trip.text = 1; onScroll(); tidy(); });
}
function step(dir) {
  if (glide) return;
  const i = stage + dir; if (i < 0 || i >= scenes.length) return;
  go(i, dir < 0);
}

const wheel = { t: 0, dir: 0, sum: 0, soft: 0, floor: 0, spent: false, inner: false };
addEventListener('wheel', e => {
  if (menu.on) { e.preventDefault(); return; }
  if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1), m = Math.abs(d); if (!m) return;
  const gap = e.timeStamp - wheel.t, dir = Math.sign(d); wheel.t = e.timeStamp;
  const fresh = gap > 160; wheel.soft = fresh ? m : mix(wheel.soft, m, .35);
  if (glide) { wheel.floor = wheel.soft; wheel.dir = dir; wheel.spent = true; return; }
  wheel.floor = Math.min(wheel.floor, wheel.soft);
  if (fresh || dir !== wheel.dir || (wheel.spent && wheel.soft > wheel.floor * 2 + 8)) Object.assign(wheel, { dir, sum: 0, spent: false, inner: false, floor: wheel.soft });
  if (wheel.spent) return;
  const [a, b] = bounds(stage);
  if (wheel.inner || (dir > 0 ? scrollY < b - 2 : scrollY > a + 2)) { wheel.inner = true; scrollTo(0, clamp(scrollY + d, a, b)); return; }
  wheel.sum += m; if (wheel.sum < 12) return;
  wheel.spent = true; wheel.floor = wheel.soft; step(dir);
}, { passive: false });

const finger = { on: false, y: 0, t: 0, v: 0, mode: '' };
addEventListener('touchstart', e => {
  finger.on = e.touches.length === 1 && !typing() && (visualViewport?.scale ?? 1) < 1.01;
  Object.assign(finger, { y0: e.touches[0].clientY, y: e.touches[0].clientY, t: e.timeStamp, v: 0, mode: glide ? 'done' : '' });
}, { passive: true });
addEventListener('touchmove', e => {
  if (menu.on) { if (e.cancelable) e.preventDefault(); return; }
  if (!finger.on || e.touches.length > 1) { finger.on = false; return; }
  const y = e.touches[0].clientY, d = finger.y - y, all = finger.y0 - y, dir = Math.sign(all);
  if (!finger.mode) {
    if (dir < 0 && stage === 0 && scrollY < 1) { finger.on = false; return; }
    // Claim the gesture on its very first move, or the browser starts a scroll of its own alongside ours.
    if (e.cancelable) e.preventDefault();
    if (Math.abs(all) < 6) return;
    const [a, b] = bounds(stage); finger.mode = (dir > 0 ? scrollY < b - 2 : scrollY > a + 2) ? 'inner' : 'step';
  }
  if (e.cancelable) e.preventDefault();
  if (finger.mode === 'inner') {
    const [a, b] = bounds(stage); scrollTo(0, clamp(scrollY + d, a, b));
    finger.v = mix(finger.v, d / Math.max(1, e.timeStamp - finger.t), .5);
  } else if (finger.mode === 'step' && Math.abs(all) > 28) { finger.mode = 'done'; step(dir); }
  finger.y = y; finger.t = e.timeStamp;
}, { passive: false });
addEventListener('touchend', () => {
  if (finger.on && finger.mode === 'inner' && Math.abs(finger.v) > .2) { const [a, b] = bounds(stage); slide(clamp(scrollY + finger.v * 260, a, b), 500); }
  finger.on = false;
}, { passive: true });

addEventListener('keydown', e => {
  if (menu.on) { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key) || (e.key === ' ' && !e.target.closest?.('a, button'))) e.preventDefault(); return; }
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select')) return;
  if (e.key === ' ' && e.target.closest?.('a, button')) return;
  const dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (!dir && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault(); if (glide) return;
  if (!dir) { go(e.key === 'Home' ? 0 : scenes.length - 1); return; }
  const [a, b] = bounds(stage);
  if (dir > 0 ? scrollY < b - 2 : scrollY > a + 2) slide(clamp(scrollY + dir * innerHeight * .7, a, b), 500); else step(dir);
});

const indexOf = hash => scenes.findIndex(el => `#${el.id}` === hash);
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const i = indexOf(a.hash); if (i < 0) return;
  e.preventDefault(); if (location.hash !== a.hash) history.pushState(null, '', i ? a.hash : location.pathname);
  toggleMenu(false); stage = nearest(); trip.on = false; trip.text = 1; go(i);
  scenes[i].tabIndex = -1; scenes[i].focus({ preventScroll: true });
});
history.scrollRestoration = 'auto';
addEventListener('popstate', e => {
  if (e.state?.project) { go(workAt); openCase(e.state.project); return; }
  closeCase(); go(Math.max(0, indexOf(location.hash)));
});

const workAt = scenes.findIndex(el => el.id === 'work'), work = scenes[workAt];
const project = { id: null };
const GROW = { duration: 750, easing: 'cubic-bezier(.3, 0, .1, 1)' };
const parts = id => ({ card: $(`#case-${id}`), row: $(`[data-open="${id}"]`, work) });
function grow({ card, row }, back) {
  if (calm.matches) return;
  const shot = $('.shot', card), now = getComputedStyle(shot).transform;
  shot.getAnimations().forEach(a => a.cancel());
  const a = $('img', row).getBoundingClientRect(), b = shot.getBoundingClientRect();
  const small = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, start = now === 'none' ? (back ? 'none' : small) : now;
  shot.animate({ transform: [start, back ? small : 'none'] }, back ? { ...GROW, duration: 550 } : GROW);
}
function openCase(id) {
  const p = parts(id); if (!p.card || project.id === id) return;
  if (project.id) closeCase(false);
  project.id = id; grow(p, false); wake();
  p.card.classList.add('open'); p.card.inert = false; work.classList.add('opened');
  p.row.setAttribute('aria-expanded', 'true'); $('.list', work).inert = true;
  $('h3', p.card).focus({ preventScroll: true });
}
function closeCase(smooth = true) {
  if (!project.id) return;
  const p = parts(project.id); project.id = null; if (smooth) grow(p, true); wake();
  p.card.classList.remove('open'); work.classList.remove('opened'); $('.list', work).inert = false;
  p.row.setAttribute('aria-expanded', 'false');
  p.card.inert = true;
  if (smooth) requestAnimationFrame(() => { if (!project.id && stage === workAt) p.row.focus({ preventScroll: true }); });
}
function tidy() {
  if (!project.id || stage === workAt) return;
  closeCase(false); if (history.state?.project) history.replaceState(null, '', location.href);
}
function leaveCase() { if (history.state?.project) history.back(); else closeCase(); }
work.addEventListener('click', e => {
  const row = e.target.closest('[data-open]');
  if (row) { history.replaceState(null, '', '#work'); history.pushState({ project: row.dataset.open }, '', '#work'); openCase(row.dataset.open); }
  else if (e.target.closest('.back')) leaveCase();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && project.id && stage === workAt) leaveCase(); });
addEventListener('focusin', e => {
  const i = scenes.findIndex(el => el !== e.target && el.contains(e.target));
  if (i >= 0 && i !== stage && !touchOnly.matches) go(i);
});

let calmDown = 0;
addEventListener('scroll', () => {
  onScroll(); if (glide) return;
  clearTimeout(calmDown);
  calmDown = setTimeout(() => {
    if (glide) return; stage = nearest();
    tidy(); if (typing() || finger.on) return;
    const [a, b] = bounds(stage); if (scrollY < a - 2 || scrollY > b + 2) slide(clamp(scrollY, a, b), 600);
  }, 180);
}, { passive: true });
let wide = innerWidth;
addEventListener('resize', () => {
  const turned = innerWidth !== wide; wide = innerWidth;
  if (!glide && !typing()) {
    // A height-only change is usually the phone's address bar: keep the reader where they are.
    const [a, b] = bounds(stage), to = turned ? a : clamp(scrollY, a, b);
    if (Math.abs(to - scrollY) > 1) scrollTo(0, to);
  }
  onScroll();
});

const burger = $('.burger'), nav = $('header nav'), phone = matchMedia('(max-width: 700px)');
function toggleMenu(on) {
  if (menu.on === on) return;
  menu.on = on; body.classList.toggle('menu', on); $('main').inert = on;
  burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', on ? 'Close menu' : 'Open menu');
  cancelAnimationFrame(menu.raf); const from = menu.e, to = on ? 1 : 0, ms = calm.matches ? 1 : 900, t0 = performance.now();
  const step = now => {
    const t = clamp((now - t0) / ms); menu.e = mix(from, to, 1 - (1 - t) ** 3); onScroll(); wake();
    if (t < 1) menu.raf = requestAnimationFrame(step);
  };
  menu.raf = requestAnimationFrame(step);
}
burger.addEventListener('click', () => toggleMenu(!menu.on));
phone.addEventListener('change', () => toggleMenu(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.on) { e.stopImmediatePropagation(); toggleMenu(false); burger.focus(); } });
onScroll();

const form = $('.ask'), note = $('#note'), send = $('button', form), ask = { fill: 0, flash: 0 };
const fields = $$('.field > :first-child', form), mail = $('.mail')?.textContent;
const FAIL = `We couldn’t send your message. ${mail ? `Please write to ${mail}.` : 'Please try again later.'}`;
function say(text, bad = false) { note.textContent = text; note.classList.toggle('bad', bad); }
form.addEventListener('input', e => {
  if (e.target.tagName === 'TEXTAREA') { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }
  e.target.removeAttribute('aria-invalid'); ask.fill = fields.filter(f => f.value.trim()).length / 3; say('');
});
form.addEventListener('submit', async e => {
  e.preventDefault(); if (send.disabled) return;
  const data = Object.fromEntries(new FormData(form)); send.disabled = true; say('Sending…');
  try {
    const res = await fetch(form.action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(45000) });
    const out = await res.json().catch(() => ({}));
    if (res.ok && out.ok) { form.reset(); fields.forEach(f => { f.style.height = ''; }); ask.fill = 0; ask.flash = 1; wake(); say('Thank you. We got your message and will reply soon.'); }
    else if (out.errors) {
      const bad = fields.filter(f => out.errors[f.name]); bad.forEach(f => f.setAttribute('aria-invalid', 'true')); bad[0]?.focus();
      say(Object.values(out.errors).join(' '), true);
    } else say(res.status === 429 ? 'Too many messages in a row. Please try again in 10 minutes.' : FAIL, true);
  } catch { say(FAIL, true); }
  send.disabled = false;
});

async function shell(n) {
  const pos = [], idx = [], seen = new Map();
  const at = (f, i, j) => {
    const a = Math.tan((i / n * 2 - 1) * Math.PI / 4), b = Math.tan((j / n * 2 - 1) * Math.PI / 4), g = f % 2 ? 1 : -1, ax = f >> 1;
    const p = [0, 0, 0]; p[ax] = g; p[(ax + 1) % 3] = a * g; p[(ax + 2) % 3] = b;
    const l = Math.hypot(...p), k = p.map(v => Math.round(v / l * 1e5)).join();
    if (!seen.has(k)) { const [x, y, z] = p.map(v => v / l), r = radius(x, y, z); seen.set(k, pos.length / 3); pos.push(x * r, y * r, z * r); }
    return seen.get(k);
  };
  for (let f = 0; f < 6; f++) for (let i = 0; i < n; i++) { if (i % 18 === 0) await breath(); for (let j = 0; j < n; j++) { const a = at(f, i, j), b = at(f, i + 1, j), c = at(f, i + 1, j + 1), d = at(f, i, j + 1); idx.push(a, b, c, a, c, d); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal.array, V = idx.length, out = { '1': [[], []], '-1': [[], []] };
  const vert = i => ({ p: pos.slice(i * 3, i * 3 + 3), n: [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]] });
  for (let t = 0; t < V; t += 3) {
    if (t % 24000 === 0) await breath();
    const tri = [vert(idx[t]), vert(idx[t + 1]), vert(idx[t + 2])]; tri.forEach(v => { v.d = v.p[0] - crack(v.p[1], v.p[2]); });
    for (const s of [1, -1]) {
      const poly = [];
      tri.forEach((a, i) => {
        const b = tri[(i + 1) % 3];
        if (a.d * s >= 0) poly.push(a);
        if (a.d * b.d < 0) { const k = a.d / (a.d - b.d); poly.push({ p: a.p.map((v, c) => mix(v, b.p[c], k)), n: a.n.map((v, c) => mix(v, b.n[c], k)) }); }
      });
      for (let i = 1; i < poly.length - 1; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) { out[s][0].push(...v.p); out[s][1].push(...v.n); }
    }
  }
  return s => { const h = new T.BufferGeometry(); h.setAttribute('position', new T.BufferAttribute(new Float32Array(out[s][0]), 3)); h.setAttribute('normal', new T.BufferAttribute(new Float32Array(out[s][1]), 3)); return h; };
}

function cut(side, rings) {
  const pos = [], u = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j < SEG; j++) {
    const a = j / SEG * TAU, t = i / rings, h = hollow(a);
    pos.push(...face(t, a, side)); u.push((t - h) / (1 - h));
    if (i < rings) { const A = i * SEG + j, B = i * SEG + (j + 1) % SEG, C = A + SEG, D = B + SEG; side > 0 ? idx.push(A, C, B, B, C, D) : idx.push(A, B, C, B, D, C); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aU', new T.BufferAttribute(new Float32Array(u), 1)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getX(rings * SEG - 5) * side > 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const x = q[i]; q[i] = q[i + 1]; q[i + 1] = x; } g.computeVertexNormals(); }
  return g;
}
function crystalGeo() {
  const pos = [], tip = [], v = (r, h, i) => [r * Math.cos(i / 6 * TAU), h, r * Math.sin(i / 6 * TAU)], put = (...p) => p.forEach(q => { pos.push(...q); tip.push(q[1]); });
  for (let i = 0; i < 6; i++) { const a = v(.86, 0, i), b = v(.86, 0, i + 1), c = v(1, .68, i), d = v(1, .68, i + 1), e = [.18, 1, .1]; put(a, c, b, b, c, d, c, e, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aTip', new T.BufferAttribute(new Float32Array(tip), 1)); g.computeVertexNormals(); return g;
}

async function surface() {
  const read = async src => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, 1024, 1024).data; };
  const base = new URL('img/', import.meta.url), [h, t] = await Promise.all([read(base + 'stone-height.jpg'), read(base + 'stone-tone.jpg')]);
  const n = 1024, o = new Uint8Array(n * n * 4), H = (x, y) => h[((y & 1023) * n + (x & 1023)) * 4];
  for (let y = 0; y < n; y++) { if (y % 128 === 0) await breath(); for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, a = (H(x - 1, y) - H(x + 1, y)) * .055, b = (H(x, y - 1) - H(x, y + 1)) * .055, l = Math.hypot(a, b, 1);
    o[i] = (a / l * .5 + .5) * 255; o[i + 1] = (b / l * .5 + .5) * 255; o[i + 2] = t[i]; o[i + 3] = h[i];
  } }
  const tex = new T.DataTexture(o, n, n, T.RGBAFormat); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}
const TRI = `
varying vec3 vOP, vON; uniform sampler2D uTex; uniform mat3 normalMatrix;
struct Rock { vec3 n; float tone; float h; };
Rock rockAt(float s, float k){ vec3 N=normalize(vON), w=pow(abs(N),vec3(5.)); w/=w.x+w.y+w.z; vec3 p=vOP*s+.37;
 vec4 X=texture2D(uTex,p.zy), Y=texture2D(uTex,p.xz), Z=texture2D(uTex,p.xy);
 vec2 a=(X.xy*2.-1.)*k, b=(Y.xy*2.-1.)*k, c=(Z.xy*2.-1.)*k;
 Rock r; r.n=normalize(vec3(N.x,N.y+a.y,N.z+a.x)*w.x+vec3(N.x+b.x,N.y,N.z+b.y)*w.y+vec3(N.x+c.x,N.y+c.y,N.z)*w.z);
 r.tone=X.z*w.x+Y.z*w.y+Z.z*w.z; r.h=X.w*w.x+Y.w*w.y+Z.w*w.z; return r; }
`;
function patch(mat, uni, { vert = '', vmain = '', frag = '', color = '', rough = '', normal = '', emit = '' }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = vert + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vmain);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + frag).replace('#include <map_fragment>', color)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', normal).replace('#include <emissivemap_fragment>', emit);
  };
  mat.customProgramCacheKey = () => color + emit;
  return mat;
}
const V3 = 'varying vec3 vOP, vON;', V3M = 'vOP=position; vON=normal;';
const ROCK = `Rock A=rockAt(.52,1.35), B=rockAt(2.1,.75); float tone=A.tone*.62+B.tone*.38, hh=A.h*.6+B.h*.4;
 vec3 rockN=normalize(A.n+B.n-normalize(vON)); vec3 rockC=mix(vec3(.018,.020,.024),vec3(.17,.178,.195),smoothstep(.12,.86,tone)); rockC=mix(rockC,vec3(.42,.45,.50),smoothstep(.70,.95,B.tone)*.55); rockC*=mix(.42,1.12,smoothstep(.15,.7,hh));`;

const HH = 2, stone = $('#stone');
let W = 1, H = 1, hw = 1, portrait = false;
const one = (p, o = .012) => ({ l: p, r: p, o, b: 0, k: 0 }), two = (l, r, b = 1, k = 0) => ({ l, r, o: .04, b, k });
const wideSet = {
  hero: [one([.43, .0, 1.38, .14, -.32, .10], .062)], split: [two([-.36, -.02, .98, .14, -1.22, .12], [.36, -.02, .98, .14, 1.22, -.12])],
  services: [two([-.50, 0, 1.92, .12, -1.62, -.35], [1.75, .5, 1.3, .3, 1.9, -.4], .7, 1)],
  work: [two([-1.7, -.5, 1.3, .3, -1.9, .4], [.60, 0, 1.55, .12, 1.45, .3], .5), two([-.16, -.74, .74, .30, -.95, -.5], [.93, .62, .82, .25, .95, .35], .8)],
  contact: [one([.56, .04, 1.06, .12, -.40, -.08], .03)],
};
const tallSet = {
  hero: [one([0, .36, .84, .14, -.32, .10], .055)], split: [two([-.47, .02, .43, .14, -1.25, .12], [.47, .02, .43, .14, 1.25, -.12], .5)],
  services: [two([0, .60, .80, .12, -1.62, -.35], [2.6, .6, .7, .3, 1.9, -.4], .4, 1)],
  work: [two([-2.6, .6, .7, .3, -1.9, .4], [0, .52, .80, .12, 1.45, .3], .4), two([-.95, .30, .42, .2, -.8, -.3], [.80, .72, .42, .2, .85, .3], .6)],
  contact: [one([0, .54, .58, .12, -.40, -.08], .03)],
};
function measure() { W = innerWidth; H = stone.clientHeight || innerHeight; portrait = W / H < .95; hw = HH * W / H; }
function poseOf(kind, i = 0) {
  const asp = W / H, fit = portrait ? Math.min(1.15, asp / .46) : Math.min(1, asp / 1.5), k = (portrait ? tallSet : wideSet)[kind][i], sc = p => p.map((v, j) => j === 2 ? v * fit : v);
  return { ...k, l: sc(k.l), r: sc(k.r) };
}
// Poses are drawn by eye, so every one is fitted to the text really on screen. The canvas is as tall as the
// window without the phone's browser bars, the text is laid out for the window with them.
const REACH = 1.1, SIDE = .94, TEXT = { hero: '.hero>[data-fade]', split: '.stage', services: '.stage>div', work: '.list', contact: '.contact>div' };
function words(el, top) {
  const box = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 }, range = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const add = q => { if (q.width && q.right > 0) { box.l = Math.min(box.l, q.left); box.r = Math.max(box.r, q.right); } };
  while (walk.nextNode()) if (walk.currentNode.data.trim()) { range.selectNodeContents(walk.currentNode); [...range.getClientRects()].forEach(add); }
  $$('input, textarea, button', el).forEach(q => add(q.getBoundingClientRect()));
  box.t = $('h1, h2, h3', el).getBoundingClientRect().top - top; box.b = el.getBoundingClientRect().bottom - top; return box;
}
function fitPose(pose, el, kind) {
  const top = el.getBoundingClientRect().top, box = words($(TEXT[kind], el) ?? $(TEXT[kind]), top), head = $('header').offsetHeight, unit = H / 4;
  const gap = Math.max(16, innerHeight * .028), px = p => ({ x: (p[0] + 1) * W / 2, y: (1 - p[1]) * H / 2, r: p[2] * unit * REACH });
  const put = (p, { x, y, r }) => p.map((v, i) => i === 0 ? x / W * 2 - 1 : i === 1 ? 1 - y / H * 2 : i === 2 ? r / unit / REACH : v);
  const l = px(pose.l), r = px(pose.r), out = { ...pose };
  if (kind === 'split') {
    const a = $('h2', el).getBoundingClientRect().bottom - top + gap, b = $('.lead', el).getBoundingClientRect().top - top - gap;
    for (const s of [l, r]) { s.r = Math.min(s.r, (b - a) / 2); s.y = clamp(s.y, a + s.r, b - s.r); }
  } else {
    const s = kind === 'work' ? r : l, whole = !pose.b;
    if (portrait) {
      const roof = whole ? Math.max(s.y - s.r, head - 6) : s.y - s.r, floor = Math.min(s.y + s.r, box.t - gap - (whole ? s.r * .14 : 0));
      s.r = Math.min(s.r, (floor - roof) / 2); s.y = floor - s.r;
    } else if (kind === 'services') s.x = Math.min(s.x, box.l - gap * 1.5 - s.r * SIDE);
    else s.x = Math.max(s.x, box.r + gap * 1.5 + s.r * SIDE);
    if (whole) Object.assign(r, l);
  }
  out.l = put(pose.l, l); out.r = put(pose.r, r); return [out, box];
}

// The drawing that stands in for the stone while it loads. style.css puts it roughly in place, here it is exact.
const outline = $('.outline');
function placeOutline() {
  if (!outline.isConnected) return;
  measure(); const [x, y, s] = fitPose(poseOf('hero'), scenes[0], 'hero')[0].l;
  outline.style.cssText = `--x:${(x + 1) * W / 2}px;--y:${(1 - y) * H / 2}px;--r:${s * H / 4 * REACH}px`;
}
placeOutline(); document.fonts?.ready.then(placeOutline); addEventListener('resize', placeOutline);

// Building the scene is split into short steps, or the outline would freeze halfway through its drawing.
const breath = () => new Promise(r => setTimeout(r));

// The stone growing over its outline: grains of rock, in their final dark colour, spread all over it in the order of the
// height map and take on relief. Only for the first seconds: discard is costly, so these are spare materials.
const SPROUT = `float seed=clamp((rockAt(1.3,1.).h*.5+rockAt(3.7,1.).h*.5-.36)/.36,0.,1.), ripe=(uBuild-.08)/.92-seed*.26; if(ripe<=0.) discard;
 diffuseColor.a=smoothstep(0.,.7,ripe); rockN=normalize(mix(normalize(vON),rockN,smoothstep(0.,.4,ripe)));`;

async function start() {
  T = await import('./vendor/three.min.js');
  const canvas = stone, small = Math.min(innerWidth, innerHeight) < 600;
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), FOV = 26, DIST = HH / Math.tan(FOV / 2 * Math.PI / 180), cam = new T.PerspectiveCamera(FOV, 1, 1, 40); cam.position.z = DIST;

  const studio = new T.Scene(), panel = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  studio.add(new T.Mesh(new T.IcosahedronGeometry(20, 2), new T.MeshBasicMaterial({ color: 0x15181d, side: T.BackSide })));
  panel(7, 5, -5, 7, 4, 0xffffff, 9); panel(2, 9, 8, 1, 2, 0xdfeaff, 7); panel(1.2, 9, -8, 0, -3, 0x9dc0ff, 9); panel(10, 2, 0, -8, 2, 0x5b7fc0, .8); panel(1, 5, 2.5, 2, 9, 0xffffff, 2.5);
  const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(studio, .03).texture;

  const key = new T.DirectionalLight(0xffffff, 3); key.position.set(-3.4, 5.2, 4.6); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3, bottom: -3, near: 1, far: 14 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; scene.add(key);
  const rim = new T.DirectionalLight(0x5b9bff, 1); rim.position.set(5, 1.5, -4); scene.add(rim);

  const uni = { uTex: { value: await surface() }, uGlow: { value: 0 }, uFocus: { value: 0 }, uPick: { value: 0 }, uBuild: { value: 1 } };
  const rock = grow => patch(new T.MeshStandardMaterial({ roughness: .82, metalness: 0 }), uni, { vert: V3, vmain: V3M, frag: TRI + 'uniform float uBuild;', color: ROCK + (grow ? SPROUT : '') + 'diffuseColor.rgb=rockC;', rough: 'roughnessFactor=mix(.92,.46,smoothstep(.55,.9,B.tone));', normal: 'normal=normalize(normalMatrix*rockN);' });
  const agate = grow => patch(new T.MeshPhysicalMaterial({ roughness: .3, metalness: 0, clearcoat: .55, clearcoatRoughness: .12 }), uni, {
    vert: V3 + 'attribute float aU; varying float vU;', vmain: V3M + 'vU=aU;',
    frag: TRI + 'varying float vU; uniform float uGlow, uBuild; float h1(float x){return fract(sin(x*91.7)*4375.5);}',
    color: ROCK + (grow ? SPROUT : '') + `float crust=smoothstep(.80,.86,vU+(A.h-.5)*.16), inn=1.-smoothstep(-.03,.03,vU);
 float q=clamp(vU,0.,1.)*17.+(A.h-.5)*2.6+(B.h-.5)*.30, i=floor(q), f=fract(q), aw=fwidth(q); float st=mix(h1(i),h1(i+1.),smoothstep(.62-aw,1.,f));
 vec3 ag=mix(vec3(.002,.009,.050),vec3(.008,.115,.72),smoothstep(.10,.72,st)); ag=mix(ag,vec3(.66,.82,1.),smoothstep(.80,1.,st)*.85);
 ag=mix(ag,vec3(.75,.87,1.),(1.-smoothstep(.0,.10,abs(vU-.06)))*.7); vec3 druse=mix(vec3(.003,.012,.06),vec3(.02,.16,.75),smoothstep(.3,.9,B.tone)); ag=mix(ag,druse,inn); diffuseColor.rgb=mix(ag,rockC,crust);`,
    rough: 'roughnessFactor=mix(mix(.24,.42,inn),.88,crust);', normal: 'normal=normalize(normalMatrix*normalize(mix(normalize(vON),rockN,max(crust,inn*.8)+.10)));', emit: 'totalEmissiveRadiance+=ag*(1.-crust)*uGlow*mix(.05,.16,inn);',
  });
  const rockMat = rock(false), cutMat = agate(false);
  const cryMat = patch(new T.MeshPhysicalMaterial({ roughness: .10, metalness: .62, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: .04 }), uni, {
    vert: 'uniform float uBuild; attribute float aTip, aAng, aHue; varying float vTip, vAng, vHue;', vmain: 'vTip=aTip; vAng=aAng; vHue=aHue; transformed*=smoothstep(aHue*.2,.4+aHue*.2,uBuild);',
    frag: 'varying float vTip, vAng, vHue; uniform float uGlow, uFocus, uPick;',
    color: `vec3 cc=mix(vec3(.001,.006,.045),vec3(.008,.13,.82),smoothstep(.15,.95,vTip+(vHue-.5)*.35)); cc=mix(cc,vec3(.42,.68,1.),smoothstep(.62,1.05,vTip)*vHue*vHue*.85); diffuseColor.rgb=cc;
 float pick=mix(1.,.35+2.6*smoothstep(.2,.95,cos(vAng-uFocus)),uPick);`,
    emit: 'float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.); totalEmissiveRadiance+=cc*uGlow*pick*(.03+.34*vTip*vTip*vTip+.40*fr*vTip);',
  });

  await new Promise(r => setTimeout(r));
  const shells = await shell(small ? 72 : 104), geo = crystalGeo(), COUNT = small ? 420 : 640;
  const halves = [];
  for (const side of [-1, 1]) {
    await breath();
    const g = new T.Group(), add = m => { m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    add(new T.Mesh(shells(side), rockMat)); await breath(); add(new T.Mesh(cut(side, small ? 70 : 110), cutMat));
    const cry = add(new T.InstancedMesh(geo.clone(), cryMat, COUNT)), r = rng(side + 9), ang = new Float32Array(COUNT), hue = new Float32Array(COUNT);
    const up = new T.Vector3(0, 1, 0), m = new T.Matrix4(), q = new T.Quaternion(), qs = new T.Quaternion(), V = a => new T.Vector3(...a);
    for (let i = 0; i < COUNT; i++) {
      const a = r() * TAU, h = hollow(a), k = Math.sqrt(r()) * .985, t = k * h, e = .012, p = V(face(t, a, side));
      const n = V(face(Math.min(t + e, h * .99), a, side)).sub(p).cross(V(face(t, a + .03, side)).sub(p)).normalize(); if (n.x * side > 0) n.negate();
      n.x -= side * .35; n.add(new T.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(.75)).normalize();
      const room = Math.abs(p.x - crack(p.y, p.z)) + .03, big = r() < .14 ? 1.7 : 1; let l = (.10 + .26 * r() * r()) * big; l = Math.min(l, room / Math.max(.3, -n.x * side) * .96, .4);
      const w = Math.min(l * (.13 + .13 * r()), .062); q.setFromUnitVectors(up, n); qs.setFromAxisAngle(up, r() * TAU); q.multiply(qs);
      cry.setMatrixAt(i, m.compose(p.addScaledVector(n, -.025), q, new T.Vector3(w, l + .025, w))); ang[i] = a; hue[i] = r();
    }
    cry.geometry.setAttribute('aAng', new T.InstancedBufferAttribute(ang, 1)); cry.geometry.setAttribute('aHue', new T.InstancedBufferAttribute(hue, 1)); cry.frustumCulled = false;
    const lamp = new T.PointLight(0x4d8dff, 0, 3, 1.6); lamp.position.set(side * .02, .05, 0); g.add(lamp); scene.add(g);
    halves.push({ g, side, lamp });
  }
  await breath();

  const CR = small ? 34 : 70, cg = new T.IcosahedronGeometry(1, 3), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), k = radius(z, x, y) + .10 * noise(x * 2, y * 2, z * 2); cp.setXYZ(i, x * k, y * k * .8, z * k); } cg.computeVertexNormals();
  const crumbs = new T.InstancedMesh(cg, rockMat, CR); crumbs.castShadow = crumbs.receiveShadow = true; crumbs.frustumCulled = false; scene.add(crumbs);
  const cr = rng(5), bits = Array.from({ length: CR }, () => { const a = cr() * TAU; return { a, y: (cr() - .5) * 2, r: .8 + cr() * 1.5, s: .012 + .06 * cr() ** 4, v: .4 + cr(), ax: new T.Vector3(cr() - .5, cr() - .5, cr() - .5).normalize(), z: cr() }; });

  const dg = new T.BufferGeometry(), DN = small ? 160 : 380, dp = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) { dp[i * 3] = (cr() - .5) * 9; dp[i * 3 + 1] = (cr() - .5) * 5; dp[i * 3 + 2] = (cr() - .5) * 4; }
  dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  const blob = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(([o, s]) => gr.addColorStop(o, s)); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); return new T.CanvasTexture(c); };
  const dust = new T.Points(dg, new T.PointsMaterial({ map: blob([[0, '#fff'], [1, '#fff0']]), color: 0x8db8ff, size: .022, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); scene.add(dust);
  const shade = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: blob([[0, 'rgba(16,22,34,.55)'], [.45, 'rgba(16,22,34,.20)'], [1, 'rgba(16,22,34,0)']]), transparent: true, depthWrite: false, toneMapped: false })); shade.position.z = -1.2; scene.add(shade);

  let quality = 1, slow = 0, frames = -150, before = 0, tune = true;
  let poses = [], reveal = 0, shown = null, stale = false, was = '';
  let keys = [], ratio = 0, jaws = null, quiet = [], story = null;
  function fitMenu() {
    if (!phone.matches) { jaws = null; return; }
    const list = links[0].offsetTop, end = nav.lastElementChild, low = end.offsetTop + end.offsetHeight, r = Math.min(W * .56, H * .3), s = r / (H / 4) / REACH, y = v => 1 - v / H * 2;
    jaws = { l: [.20, y(list - 26 - r), s, .30, -1.30, .30], r: [-.20, y(low + 26 + r), s, -.30, 1.30, .30], o: .02, b: .5, k: 0 };
    jaws.box = { l: 0, r: W * .8, t: list, b: low };
  }
  function layout() {
    measure(); const max = root.scrollHeight - innerHeight, fitted = scenes.map(el => fitPose(poseOf(el.dataset.scene), el, el.dataset.scene));
    keys = scenes.map((el, i) => [Math.min(el.offsetTop, max), fitted[i][0]]); quiet = fitted.map(f => f[1]);
    poses = [keys[workAt][1], poseOf('work', 1)]; fitMenu();
    const about = $('.case .about'), top = work.getBoundingClientRect().top; story = { ...words(about, top), t: about.getBoundingClientRect().top - top };
    if (portrait) { const l = poses[1].l; l[1] = Math.max(l[1], 1 - (story.t - 14 - l[2] * H / 4 * REACH) / H * 2); }
    ratio = Math.min(devicePixelRatio || 1, small ? 1.6 : 2) * quality;
    // Resizing clears the canvas, so do it only for a real change and redraw before the browser paints.
    if (was !== (was = `${W} ${H} ${ratio}`)) { R.setPixelRatio(ratio); R.setSize(W, H, false); stale = true; }
    cam.aspect = W / H; cam.updateProjectionMatrix(); if (stale && shown) { stale = false; R.render(scene, cam); } wake();
  }
  function sample(y) {
    if (y >= keys.at(-1)[0]) return keys.at(-1)[1];
    let i = 0; while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
    const [y0, a] = keys[i], [y1, b] = keys[i + 1], t = smooth(clamp((y - y0) / Math.max(1, y1 - y0))), v = (p, q) => p.map((x, j) => mix(x, q[j], t));
    return { l: v(a.l, b.l), r: v(a.r, b.r), o: mix(a.o, b.o, t), b: mix(a.b, b.b, t), k: mix(a.k, b.k, t) };
  }

  const contact = $('.contact');
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, near: 0, on: false };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.on = true; mouse.x = e.clientX / W * 2 - 1; mouse.y = 1 - e.clientY / H * 2; });
  root.addEventListener('pointerleave', () => { mouse.on = false; mouse.x = mouse.y = 0; });
  const eu = new T.Euler(0, 0, 0, 'XYZ'), off = new T.Vector3(), mt = new T.Matrix4(), mq = new T.Quaternion(), ms = new T.Vector3(), mp = new T.Vector3();
  let sy = scrollY, last = 0, clock = 0, dark = night, focus = 0, pick = 0, askOpen = 0, pace = 1, live = 0;
  // Over its outline the stone appears in the very same pose; anywhere else it turns and closes as it comes in.
  const traced = scrollY < innerHeight * .5, skins = traced && !calm.matches ? [[0, rock(true)], [1, agate(true)]] : [];
  skins.forEach(([, m]) => { m.transparent = true; });
  const wear = young => skins.forEach(([i, m]) => halves.forEach(({ g }) => { g.children[i].material = young ? m : [rockMat, cutMat][i]; g.children[i].renderOrder = young ? 2 - i : 0; }));
  let build = skins.length ? 0 : 1, intro = calm.matches || traced ? 1 : 0;

  const lifted = s => { const lift = Math.max(0, scrollY - contact.offsetTop) / H * 2, up = p => p.map((v, i) => i === 1 ? v + lift : v); return { ...s, l: up(s.l), r: up(s.r) }; };
  const blend = (a, b, t) => { const v = (p, q) => p.map((x, i) => mix(x, q[i], t)); return { l: v(a.l, b.l), r: v(a.r, b.r), o: mix(a.o, b.o, t), b: mix(a.b, b.b, t), k: mix(a.k, b.k, t) }; };
  let running = false;
  function run() { if (running || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  function frame(now) {
    if (document.hidden) { running = false; return; }
    const dt = clamp((now - last) / 1000, .001, .04); last = now; const still = calm.matches, ease = k => still ? 1 : 1 - Math.exp(-dt * k);
    if (tune && ++frames > 50) {
      slow = slow ? mix(slow, dt, .05) : dt;
      if (frames > 110) {
        if (before && slow > before * .87) { quality = Math.min(1, quality + .2); tune = false; layout(); }
        else if (slow > .024 && quality > .5) { before = slow; quality -= .2; layout(); } else before = 0;
        slow = frames = 0;
      }
    }
    const idle = now - life.at > REST; pace += ((idle ? 0 : 1) - pace) * ease(idle ? 2 : 3);
    if (!still) clock += dt * pace * live;
    sy = trip.on ? scrollY : sy + (scrollY - sy) * ease(9); if (canvas.classList.contains('ready')) { if (build < 1) { build = Math.min(1, build + dt / 2.2); if (build === 1) wear(false); } intro += (1 - intro) * ease(1.9); live += (1 - live) * ease(1.2); }
    dark += (night - dark) * ease(18);
    if (!still) { mouse.tx += (mouse.x * live - mouse.tx) * ease(3); mouse.ty += (mouse.y * live - mouse.ty) * ease(3); }
    reveal += ((project.id ? 1 : 0) - reveal) * ease(4.5); keys[workAt][1] = blend(poses[0], poses[1], reveal);
    if (trip.on && !trip.from) trip.from = shown ?? sample(sy);
    const page = trip.on ? blend(trip.from, sample(trip.to), trip.e) : lifted(sample(sy)), top = contact.offsetTop, s = menu.e && jaws ? blend(page, jaws, menu.e) : page; shown = page;
    const near = clamp(1 - (top - sy) / (H * .5)); ask.flash *= still ? 0 : Math.exp(-dt * 1.6); askOpen += (near * (ask.fill * .20 + ask.flash * .16) - askOpen) * ease(3.5);
    const whole = 1 - clamp(s.b * 3), dx = (mouse.x - s.l[0]) * hw, dy = (mouse.y - s.l[1]) * HH;
    mouse.near += ((mouse.on && !still ? live * Math.exp(-(dx * dx + dy * dy) / (s.l[2] * s.l[2]) * .9) : 0) - mouse.near) * ease(4);
    const open = s.o + askOpen + whole * (mouse.near * .085 + (1 - intro) * .55 + (still ? 0 : .006 * Math.sin(clock * .9)));
    halves.forEach(({ g, side, lamp }) => {
      const p = side < 0 ? s.l : s.r, sway = still ? 0 : Math.sin(clock * .35 + (1 - whole) * side) * .07;
      eu.set(p[3] - mouse.ty * .10, p[4] + mouse.tx * .16 + sway + (1 - intro) * 1.1, p[5]); g.quaternion.setFromEuler(eu);
      off.set(side * open * p[2], 0, 0).applyQuaternion(g.quaternion);
      g.position.set(p[0] * hw, p[1] * HH + (still ? 0 : Math.sin(clock * .6 + (1 - whole) * side) * .022), 0).add(off); g.scale.setScalar(p[2] * mix(.86, 1, intro));
      lamp.intensity = (.35 + 1.1 * dark) * p[2] * p[2] * (.35 + clamp(open * 9 + s.b));
    });
    uni.uBuild.value = build; uni.uGlow.value = mix(1.3, 1.25, dark) + ask.flash * near * 5; pick += ((active < 0 ? 0 : 1) - pick) * ease(5); uni.uPick.value = s.k * pick; const goal = active < 0 ? focus : mix(2.2, -2.2, active / (items.length - 1)); focus += (goal - focus) * ease(3.2); uni.uFocus.value = focus;
    const cx = (s.l[0] + s.r[0]) / 2 * hw * (1 - s.k) + s.l[0] * hw * s.k, cy = (s.l[1] + s.r[1]) / 2 * HH, cs = Math.max(s.l[2], .55);
    const calmBox = menu.on && jaws ? jaws.box : project.id ? story : quiet[stage], drift = menu.on ? 0 : scrollY - scenes[stage].offsetTop;
    bits.forEach((c, i) => {
      const e = clamp(s.b * 1.4 - c.z * .4), a = c.a + clock * .035 * c.v + sy * .00022, rad = c.r * e * cs * 1.15;
      mp.set(cx + Math.cos(a) * rad * 1.5, cy + c.y * e * HH * .8, Math.sin(a) * rad - .5); mq.setFromAxisAngle(c.ax, clock * .3 * c.v + i);
      const near = DIST / (DIST - mp.z), x = (mp.x / hw * near + 1) * W / 2, y = (1 - mp.y / HH * near) * H / 2 + drift;
      const away = calmBox ? Math.hypot(Math.max(calmBox.l - x, 0, x - calmBox.r), Math.max(calmBox.t - y, 0, y - calmBox.b)) : 99;
      c.q = mix(c.q ?? 1, clamp((away - 12) / 40), ease(6)); ms.setScalar(c.s * e * c.q * (portrait ? .7 : 1)); crumbs.setMatrixAt(i, mt.compose(mp, mq, ms));
    }); crumbs.instanceMatrix.needsUpdate = true;
    dust.material.opacity = .55 * dark; dust.rotation.y = clock * .012; dust.position.y = sy * .00012;
    shade.position.x = s.l[0] * hw * 1.05; shade.position.y = s.l[1] * HH - s.l[2] * 1.18; shade.scale.set(s.l[2] * 3, s.l[2] * .42, 1); shade.material.opacity = (1 - dark) * whole * smooth(build);
    scene.environmentIntensity = mix(1.0, .62, dark); key.intensity = mix(3.4, 2.6, dark); rim.intensity = mix(.6, 5, dark);
    R.render(scene, cam);
    if (idle && pace < .01 && Math.abs((project.id ? 1 : 0) - reveal) < .001 && !trip.on && Math.abs(scrollY - sy) < .5) { running = false; return; }
    requestAnimationFrame(frame);
  }
  layout(); addEventListener('resize', layout); document.fonts?.ready.then(layout); new ResizeObserver(layout).observe($('main'));
  await R.compileAsync(scene, cam); R.render(scene, cam);
  if (skins.length) { await breath(); wear(true); uni.uBuild.value = 0; await R.compileAsync(scene, cam); R.render(scene, cam); }
  // The stone comes in as soon as the last line is drawn, or at once if the reader has already moved on.
  const drawing = outline.getAnimations({ subtree: true }).filter(a => a.effect.getComputedTiming().endTime < Infinity);
  while (traced && scrollY < 2 && !menu.on && drawing.some(a => a.playState === 'running')) await new Promise(requestAnimationFrame);
  // Let one frame put everything in its place while the canvas is still hidden.
  life.start = run; wake(); await new Promise(requestAnimationFrame);
  if (scrollY < 2 && !menu.on && skins.length) canvas.classList.add('build'); else { build = 1; wear(false); }
  canvas.classList.add('ready'); outline.classList.add('done'); wake();
  setTimeout(() => { canvas.classList.remove('build'); outline.remove(); }, 1700);
}
requestAnimationFrame(() => setTimeout(() => start().catch(e => { console.error(e); $('#stone').remove(); }), 60));
