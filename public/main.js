import { CRYSTALS, PIECES, SEG, TAU, clamp, crack, crystals, face, hollow, hub, mix, noise, outline, pieces, radius, rng, smooth } from './shape.js';

let T; // three.js, loaded in start(): the page must work before it arrives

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
  root.style.backgroundColor = paint; root.style.setProperty('--paint', paint); root.classList.remove('night'); themeMeta.content = paint;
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
  cancelAnimationFrame(glide); finger.rolling = false; const t0 = performance.now();
  const step = now => {
    let t = clamp((now - t0) / ms); if (tick(t) === 'over') t = 1; wake();
    if (t < 1) { glide = requestAnimationFrame(step); return; }
    glide = 0; done?.(); mark();
  };
  glide = requestAnimationFrame(step);
}
function slide(to, ms = STEP) {
  if (calm.matches) { scrollTo(0, to); return; }
  const from = scrollY; if (Math.abs(to - from) < 1) return;
  animate(ms, t => { scrollTo(0, mix(from, to, wave(t))); onScroll(); });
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
  }, () => { trip.on = false; trip.text = 1; onScroll(); });
}
function step(dir) {
  if (glide) return;
  const i = stage + dir; if (i < 0 || i >= scenes.length) return;
  go(i, dir < 0);
}

const project = { id: null, covers: false, leaving: false };
const wheel = { t: 0, dir: 0, sum: 0, soft: 0, floor: 0, spent: false, inner: false };
addEventListener('wheel', e => {
  if (project.id) return;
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

// Inside a section taller than the screen the page follows the finger, then rolls on at the speed it was let go with
// and slows down by itself. A new touch catches it at once.
const ROLL = 500, finger = { on: false, y: 0, t: 0, v: 0, at: 0, mode: '', rolling: false };
function roll(v) {
  const from = finger.at, [a, b] = bounds(stage), far = v * ROLL, ms = ROLL * Math.log(Math.max(2, Math.abs(far) * 2));
  animate(ms, t => {
    const to = from + far * (1 - Math.exp(-t * ms / ROLL)); scrollTo(0, clamp(to, a, b)); onScroll();
    if (to <= a || to >= b) return 'over';
  }, () => { finger.rolling = false; });
  finger.rolling = true;
}
addEventListener('touchstart', e => {
  if (project.id) { finger.on = false; return; }
  if (finger.rolling) { cancelAnimationFrame(glide); glide = 0; finger.rolling = false; }
  finger.on = e.touches.length === 1 && !typing() && (visualViewport?.scale ?? 1) < 1.01;
  Object.assign(finger, { x0: e.touches[0].clientX, rail: e.target.closest?.('.rail'), y0: e.touches[0].clientY, y: e.touches[0].clientY, t: e.timeStamp, v: 0, mode: glide ? 'done' : '' });
}, { passive: true });
addEventListener('touchmove', e => {
  if (project.id) return;
  if (menu.on) { if (e.cancelable) e.preventDefault(); return; }
  if (!finger.on || e.touches.length > 1) { finger.on = false; return; }
  const y = e.touches[0].clientY, d = finger.y - y, all = finger.y0 - y, dir = Math.sign(all);
  if (!finger.mode) {
    // Sideways over the list of projects the finger moves the list, not the page
    if (finger.rail && Math.abs(e.touches[0].clientX - finger.x0) > Math.abs(all)) { finger.on = false; return; }
    if (dir < 0 && stage === 0 && scrollY < 1) { finger.on = false; return; }
    // Claim the gesture on its very first move, or the browser starts a scroll of its own alongside ours.
    if (e.cancelable) e.preventDefault();
    if (Math.abs(all) < 6) return;
    const [a, b] = bounds(stage); finger.mode = (dir > 0 ? scrollY < b - 2 : scrollY > a + 2) ? 'inner' : 'step'; finger.at = scrollY;
  }
  if (e.cancelable) e.preventDefault();
  if (finger.mode === 'inner') {
    const [a, b] = bounds(stage); finger.at = clamp(finger.at + d, a, b); scrollTo(0, finger.at);
    finger.v = mix(finger.v, d / Math.max(1, e.timeStamp - finger.t), .5);
  } else if (finger.mode === 'step' && Math.abs(all) > 28) { finger.mode = 'done'; step(dir); }
  finger.y = y; finger.t = e.timeStamp;
}, { passive: false });
addEventListener('touchend', e => {
  // A finger that stopped before letting go leaves the page where it is
  if (finger.on && finger.mode === 'inner' && Math.abs(finger.v) > .05 && e.timeStamp - finger.t < 80) roll(finger.v);
  finger.on = false;
}, { passive: true });

addEventListener('keydown', e => {
  if (project.id) return;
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
// The address always names the section on the screen, and after a reload the page opens on it. The browser does not restore
// the position by itself: it kept one that no longer matched the address and jumped there late, in the middle of things.
function mark() {
  if (project.id || trip.on) return;
  const hash = stage ? `#${scenes[stage].id}` : ''; if (location.hash !== hash) history.replaceState(history.state, '', hash || location.pathname + location.search);
}
history.scrollRestoration = 'manual';
function land() {
  const i = indexOf(location.hash); if (i < 0) return;
  let y = -1; try { y = +(sessionStorage.getItem('y') ?? -1); } catch {}
  const [a, b] = bounds(i); stage = i; scrollTo(0, y > a && y <= b ? y : a); onScroll();
}
land(); addEventListener('load', () => { if (!project.id && !glide && indexOf(location.hash) === stage && nearest() !== stage) land(); });
addEventListener('pagehide', () => { try { sessionStorage.setItem('y', scrollY); } catch {} });

// The list of projects and the pages that open from it. A page grows out of its card: the card's cut-corner outline
// opens up to the whole screen. Over the page lies a copy of the banner, the veil. It starts exactly on the picture in the
// card and ends exactly on the banner of the page, so neither the first nor the last frame changes anything.
const workAt = scenes.findIndex(el => el.id === 'work'), rail = $('.rail'), pager = $('.turn');
const caseOf = hash => $$('.case').find(el => `#${el.id}` === hash), cardOf = el => $(`.card[href="#${el.id}"]`), faceOf = el => $('.face', el);
// cubic-bezier(x1, 0, x2, 1), the same curve as in CSS
const bezier = (x1, x2) => x => { let a = 0, b = 1, t = x; for (let k = 0; k < 24; k++) { t = (a + b) / 2; if (3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3 < x) a = t; else b = t; } return t * t * (3 - 2 * t); };
const SOFT = bezier(.6, .1), CURTAIN = bezier(.6, .2), EVEN = t => t;
const octagon = ({ left: l, top: t, right: r, bottom: b }, c) => `polygon(${[[l + c, t], [r - c, t], [r, t + c], [r, b - c], [r - c, b], [l + c, b], [l, b - c], [l, t + c]].map(p => p.map(v => `${v.toFixed(1)}px`).join(' ')).join(', ')})`;
const cutOf = () => clamp(innerWidth * .018, 14, 28); // the same as --cut in style.css
const veils = new Map($$('.case').map(el => {
  const veil = document.createElement('div'), img = faceOf(el).cloneNode(); veil.className = 'veil'; img.className = ''; veil.append(img); el.append(veil); return [el, veil];
}));
// One loop moves the outline of the page, the veil and its picture together. Left to the browser, these run on different threads:
// they drift apart on the way, and the switch back at the end shows as a blink.
// A state: box of the page (left, top, right, bottom, cut), box of the veil, picture (x, y, scale), opacity of the veil, of the page.
const motion = new Map();
function place(el, v) {
  const veil = veils.get(el), [l, t, r, b, c, vl, vt, vr, vb, x, y, k, haze, all] = v;
  el.style.clipPath = octagon({ left: l, top: t, right: r, bottom: b }, c); el.style.opacity = all;
  veil.style.clipPath = `inset(${vt}px ${el.clientWidth - vr}px ${innerHeight - vb}px ${vl}px)`; veil.style.opacity = haze; veil.firstChild.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
}
function move(el, from, to, ms, ease, done) {
  cancelAnimationFrame(motion.get(el)?.raf); const m = { v: from, raf: 0 }; let t0 = 0; motion.set(el, m); place(el, from);
  // The clock starts after the first frame is on the screen: opening a long page takes a moment
  const step = now => {
    t0 ||= now; const t = clamp((now - t0) / ms), e = ease(t); m.v = from.map((a, i) => mix(a, to[i], e)); place(el, m.v); wake();
    if (t < 1) m.raf = requestAnimationFrame(step); else done();
  };
  m.raf = requestAnimationFrame(step);
}
function still(el) {
  cancelAnimationFrame(motion.get(el)?.raf); motion.delete(el); const veil = veils.get(el);
  for (const x of [el, veil]) { x.style.clipPath = ''; x.style.opacity = ''; } veil.firstChild.style.transform = '';
}
// Where a picture of 16:10 lies when it fills the box
const fill = q => { const w = Math.max(q.width, q.height * 1.6); return { x: q.left + (q.width - w) / 2, y: q.top + (q.height - w / 1.6) / 2, w }; };
function grow(el, back, done) {
  const now = motion.get(el)?.v; el.classList.add('moving');
  const W = el.clientWidth, H = innerHeight, card = $('.shot', cardOf(el)), a = card.getBoundingClientRect(), h = $('.head', el).getBoundingClientRect();
  // Scrolled out of sight, the banner waits right above the screen and comes down from there
  const top = Math.max(h.top, -h.height), b = { left: h.left, right: h.right, width: h.width, height: h.height, top, bottom: top + h.height };
  const from = fill($('img', card).getBoundingClientRect()), to = fill(b); veils.get(el).firstChild.style.width = `${to.w}px`;
  const small = [a.left, a.top, a.right, a.bottom, cutOf(), a.left, a.top, a.right, a.bottom, from.x, from.y, from.w / to.w, 1, 1], full = [0, 0, W, H, 0, b.left, b.top, b.right, b.bottom, to.x, to.y, 1, 1, 1];
  const but = (v, i, x) => v.map((q, k) => k === i ? x : q);
  // At the end of the way out the veil fades and leaves the soft edge of the banner, at the end of the way back the page fades over the same picture in its card
  if (!back) move(el, now ?? small, full, 900, SOFT, () => move(el, full, but(full, 12, 0), 250, EVEN, done));
  else if (now) move(el, now, small, 700, SOFT, () => move(el, small, but(small, 13, 0), 120, EVEN, done));
  else move(el, but(full, 12, 0), full, 100, EVEN, () => move(el, full, small, 700, SOFT, () => move(el, small, but(small, 13, 0), 120, EVEN, done)));
}
const seen = new IntersectionObserver(list => list.forEach(q => { if (q.isIntersecting) q.target.classList.add('in'); }), { rootMargin: '0px 0px -12% 0px' });
$$('.intro, .show, .end').forEach(el => seen.observe(el));
function tidy(el) { still(el); el.classList.remove('moving', 'down'); $$('.in', el).forEach(q => q.classList.remove('in')); }
function settle(el, card) {
  // A closing dialog hands the focus back to the card. On the way to another section that must not pull the page to the list.
  const at = document.activeElement, held = el.contains(at) || at === document.body ? scenes[stage] : at;
  project.covers = false; project.closing = true; if (el.open) el.close(); el.scrollTop = 0;
  if (!card) { held.tabIndex < 0 && (held.tabIndex = -1); held.focus({ preventScroll: true }); }
  project.closing = false;
  // Only a page that is already off the screen drops its outline
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!el.open) tidy(el); }));
  if (card) cardOf(el).focus({ preventScroll: true });
}
for (const img of $$('.shot img, .face, .veil img')) img.decoding = 'sync';
function openCase(el, smooth = true) {
  if (project.id === el.id) return;
  if (!smooth) rail.scrollLeft = cardOf(el).parentNode.offsetLeft - rail.firstElementChild.offsetLeft;
  if (project.id) closeCase(false);
  $$('img', el).forEach(img => { img.loading = 'eager'; });
  project.id = el.id; project.leaving = false; if (!el.open) { tidy(el); el.showModal(); el.scrollTop = 0; } else if (!el.classList.contains('moving')) still(el); $('h2', el).focus({ preventScroll: true });
  themeMeta.content = getComputedStyle(el).backgroundColor;
  const done = () => { project.covers = true; still(el); el.classList.remove('moving'); root.style.backgroundColor = getComputedStyle(el).backgroundColor; };
  if (!smooth || calm.matches) done(); else grow(el, false, done);
}
function closeCase(smooth = true) {
  const el = project.id && document.getElementById(project.id); if (!el) return;
  project.id = null; project.covers = false; project.leaving = false; onScroll(); wake();
  if (calm.matches) { settle(el, smooth); return; }
  // Closed on the way to another section the page goes up like a curtain while the site flies there, back to the list it folds into its card
  if (!smooth) {
    still(el); el.classList.remove('moving'); const v = bottom => [0, -innerHeight, el.clientWidth, bottom, cutOf(), 0, 0, 0, 0, 0, 0, 1, 1, 1];
    move(el, v(innerHeight + cutOf()), v(-1), 900, CURTAIN, () => settle(el)); return;
  }
  grow(el, true, () => settle(el, true));
}
// A second click while the page is leaving would go one more step back in the history
function leaveCase() { if (!project.id || project.leaving) return; project.leaving = true; if (history.state?.project) history.back(); else { history.replaceState(null, '', '#work'); closeCase(); } }
function enterCase(el, smooth) { history.replaceState(null, '', '#work'); history.pushState({ project: el.id }, '', `#${el.id}`); openCase(el, smooth); }
rail.addEventListener('click', e => {
  const card = e.target.closest('.card'); if (!card || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); if (!glide) enterCase(caseOf(card.hash));
});
for (const el of $$('.case')) {
  let was = 0;
  el.addEventListener('scroll', () => { const y = el.scrollTop, end = el.scrollHeight - el.clientHeight - 40; if (Math.abs(y - was) < 6) return; el.classList.toggle('down', y > was && y > 80 && y < end); was = y; }, { passive: true });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); leaveCase(); } });
  el.addEventListener('cancel', e => { e.preventDefault(); leaveCase(); });
  el.addEventListener('close', () => { if (!el.open && project.id === el.id) { project.id = null; settle(el, true); onScroll(); wake(); } });
  el.addEventListener('click', e => { if (e.target.closest('.back')) leaveCase(); else if (e.target.closest('a[href^="#"]')) closeCase(false); });
}
addEventListener('popstate', () => {
  const el = caseOf(location.hash); if (el) { if (stage !== workAt) go(workAt); openCase(el); return; }
  const to = Math.max(0, indexOf(location.hash)); closeCase(to === workAt); go(to);
});
{ const el = caseOf(location.hash); if (el) { scrollTo(0, scenes[workAt].offsetTop); stage = workAt; enterCase(el, false); } }
const [prev, next] = $$('button', pager);
function railEnds() { const max = rail.scrollWidth - rail.clientWidth; pager.hidden = max < 8; prev.disabled = rail.scrollLeft < 8; next.disabled = rail.scrollLeft > max - 8; }
const shift = dir => rail.scrollBy({ left: dir * $('li', rail).offsetWidth * 1.05, behavior: calm.matches ? 'auto' : 'smooth' });
prev.addEventListener('click', () => shift(-1)); next.addEventListener('click', () => shift(1));
rail.addEventListener('scroll', () => { railEnds(); wake(); }, { passive: true }); new ResizeObserver(railEnds).observe(rail);

addEventListener('focusin', e => {
  if (project.closing) return;
  const i = scenes.findIndex(el => el !== e.target && el.contains(e.target));
  if (i >= 0 && i !== stage && !touchOnly.matches) go(i);
});

let calmDown = 0;
addEventListener('scroll', () => {
  onScroll(); if (glide) return;
  clearTimeout(calmDown);
  calmDown = setTimeout(() => {
    if (glide) return; stage = nearest(); mark();
    if (typing() || finger.on) return;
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
  const N = g.attributes.normal.array, V = idx.length, out = { '1': [[], [], []], '-1': [[], [], []] };
  const vert = i => ({ p: pos.slice(i * 3, i * 3 + 3), n: [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]] });
  for (let t = 0; t < V; t += 3) {
    if (t % 24000 === 0) await breath();
    const tri = [vert(idx[t]), vert(idx[t + 1]), vert(idx[t + 2])]; tri.forEach(v => { v.d = v.p[0] - crack(v.p[1], v.p[2]); });
    for (const s of [1, -1]) {
      const poly = [];
      tri.forEach((a, i) => {
        const b = tri[(i + 1) % 3];
        if (a.d * s >= 0) poly.push(a);
        if (a.d * b.d < 0) { const k = a.d / (a.d - b.d); poly.push({ d: 0, p: a.p.map((v, c) => mix(v, b.p[c], k)), n: a.n.map((v, c) => mix(v, b.n[c], k)) }); }
      });
      for (let i = 1; i < poly.length - 1; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) { out[s][0].push(...v.p); out[s][1].push(...v.n); out[s][2].push(v.d); }
    }
  }
  const whole = s => { const h = new T.BufferGeometry(); h.setAttribute('position', new T.BufferAttribute(new Float32Array(out[s][0]), 3)); h.setAttribute('normal', new T.BufferAttribute(new Float32Array(out[s][1]), 3)); return h; };
  return { whole, chunks: (s, count) => chunks(...out[s], s, count) };
}

// The same shell broken into solid pieces of rock: each has its part of the surface, side walls and a pointed root.
// SPROUT pushes them out of the hollow; fully grown they add up to exactly the whole shell.
async function chunks(P, N, D, side, count) {
  const pos = [], nor = [], cell = [], cells = pieces(side, count).map(({ s, late }) => {
    const h = hub(...s); return { s, at: [...s.map(c => c * h * .9), .10 + .40 * Math.abs(s[0]) + .12 * late], end: s.map(c => c * mix(h, radius(...s), .4)) };
  });
  const dot = (p, s) => p[0] * s[0] + p[1] * s[1] + p[2] * s[2];
  const put = (c, n, ...vs) => vs.forEach(v => { pos.push(...(v.p ?? v)); nor.push(...(n ?? v.n)); cell.push(...c.at); });
  const flat = (c, a, b, d) => {
    const u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
    if (l > 1e-12) put(c, n.map(v => v / l), a, b, d);
  };
  const root = (p, c) => {
    const l = Math.hypot(...p), k = mix(hub(...p.map(v => v / l)), l, .5) / l, q = p.map((v, i) => mix(v * k, c.end[i], .12)), x = crack(q[1], q[2]) + side * .015;
    if ((q[0] - x) * side < 0) q[0] = x; return q;
  };
  // Borders between cells are planes through the centre. An edge marked e gets a wall under it.
  const clip = (poly, c, o) => {
    const m = c.s.map((v, i) => v - o.s[i]), res = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], da = dot(a.p, m), db = dot(b.p, m); if (da >= 0) res.push(a);
      if (da >= 0 !== db >= 0) { const k = da / (da - db); res.push({ p: a.p.map((v, j) => mix(v, b.p[j], k)), n: a.n.map((v, j) => mix(v, b.n[j], k)), e: da >= 0 || a.e }); }
    });
    return res;
  };
  for (let t = 0; t < D.length; t += 3) {
    if (t % 18000 === 0) await breath();
    const tri = [t, t + 1, t + 2].map(i => ({ p: P.slice(i * 3, i * 3 + 3), n: N.slice(i * 3, i * 3 + 3), d: D[i] }));
    tri.forEach((a, i) => { a.e = a.d === 0 && tri[(i + 1) % 3].d === 0; });
    const own = [...new Set(tri.map(v => { let top = -9, k = 0; for (let i = 0; i < cells.length; i++) { const d = dot(v.p, cells[i].s); if (d > top) { top = d; k = i; } } return k; }))];
    for (const k of own) {
      const c = cells[k]; let poly = tri; for (const o of own) if (o !== k) poly = clip(poly, c, cells[o]);
      for (let i = 1; i < poly.length - 1; i++) put(c, null, poly[0], poly[i], poly[i + 1]);
      poly.forEach((a, i) => { if (!a.e) return; const b = poly[(i + 1) % poly.length], A = root(a.p, c), B = root(b.p, c); flat(c, a.p, A, B); flat(c, a.p, B, b.p); flat(c, A, c.end, B); });
    }
  }
  const g = new T.BufferGeometry(); for (const [name, list, n] of [['position', pos, 3], ['normal', nor, 3], ['aCell', cell, 4]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(list), n));
  return g;
}

function cut(side, rings) {
  const pos = [], u = [], rim = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j < SEG; j++) {
    const a = j / SEG * TAU, t = i / rings, h = hollow(a);
    pos.push(...face(t, a, side)); rim.push(...face(h, a, side), noise(Math.cos(a) * 3, Math.sin(a) * 3, side * 5) * .5 + .5); u.push((t - h) / (1 - h));
    if (i < rings) { const A = i * SEG + j, B = i * SEG + (j + 1) % SEG, C = A + SEG, D = B + SEG; side > 0 ? idx.push(A, C, B, B, C, D) : idx.push(A, B, C, B, D, C); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aU', new T.BufferAttribute(new Float32Array(u), 1)); g.setAttribute('aRim', new T.BufferAttribute(new Float32Array(rim), 4)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getX(rings * SEG - 5) * side > 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const x = q[i]; q[i] = q[i + 1]; q[i + 1] = x; } g.computeVertexNormals(); }
  return g;
}
function crystalGeo() {
  const pos = [], tip = [], v = (r, h, i) => [r * Math.cos(i / 6 * TAU), h, r * Math.sin(i / 6 * TAU)], put = (...p) => p.forEach(q => { pos.push(...q); tip.push(q[1]); });
  for (let i = 0; i < 6; i++) { const a = v(.86, 0, i), b = v(.86, 0, i + 1), c = v(1, .68, i), d = v(1, .68, i + 1), e = [.18, 1, .1]; put(a, c, b, b, c, d, c, e, d); if (i > 0 && i < 5) put(v(.86, 0, 0), a, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aTip', new T.BufferAttribute(new Float32Array(tip), 1)); g.computeVertexNormals(); return g;
}

// The maps of the stone's surface, on their way from the very start
const maps = Promise.all(['height', 'tone'].map(async name => {
  const im = new Image(); im.src = new URL(`img/stone-${name}.webp`, import.meta.url); await im.decode();
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, 1024, 1024).data;
}));
maps.catch(() => {});
async function surface() {
  const [h, t] = await maps;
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
function patch(mat, uni, { vert = '', vmain = '', place = '', frag = '', color = '', rough = '', normal = '', emit = '', end = '' }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = vert + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vmain).replace('#include <project_vertex>', '#include <project_vertex>\n' + place);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + frag).replace('#include <map_fragment>', color)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', normal).replace('#include <emissivemap_fragment>', emit).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + end);
  };
  mat.customProgramCacheKey = () => vert + vmain + color + emit + end;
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
  work: [two([-1.7, -.5, 1.3, .3, -1.9, .4], [.60, 0, 1.55, .12, 1.45, .3], .5), two([-.30, -.92, .80, .30, -.95, -.5], [.80, .66, 1.05, .25, .95, .35], .8)],
  contact: [one([.56, .04, 1.06, .12, -.40, -.08], .03)],
};
const tallSet = {
  hero: [one([0, .36, .84, .14, -.32, .10], .055)], split: [two([-.47, .02, .43, .14, -1.25, .12], [.47, .02, .43, .14, 1.25, -.12], .5)],
  services: [two([0, .60, .80, .12, -1.62, -.35], [2.6, .6, .7, .3, 1.9, -.4], .4, 1)],
  work: [0, 1].map(() => two([-2.6, .6, .7, .3, -1.9, .4], [0, .52, .80, .12, 1.45, .3], .4)),
  contact: [one([0, .54, .58, .12, -.40, -.08], .03)],
};
function measure() { W = innerWidth; H = stone.clientHeight || innerHeight; portrait = W / H < .95; hw = HH * W / H; }
function poseOf(kind, i = 0) {
  const asp = W / H, fit = portrait ? Math.min(1.15, asp / .46) : Math.min(1, asp / 1.5), k = (portrait ? tallSet : wideSet)[kind][i], sc = p => p.map((v, j) => j === 2 ? v * fit : v);
  return { ...k, l: sc(k.l), r: sc(k.r) };
}
// Poses are drawn by eye, so every one is fitted to the text really on screen. The canvas is as tall as the
// window without the phone's browser bars, the text is laid out for the window with them.
const REACH = 1.1, SIDE = .94, TEXT = { hero: '.hero>[data-fade]', split: '.stage', services: '.stage>div', work: '.stage', contact: '.contact>div' };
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
  if (kind === 'work' && !portrait) {
    // One project leaves room for the stone beside it, over several the halves look out from behind the cards
    if (!el.classList.contains('many')) r.x = Math.max(r.x, $('.card', el).getBoundingClientRect().right + gap * 1.5 + r.r * SIDE);
  } else if (kind === 'split') {
    const a = $('h2', el).getBoundingClientRect().bottom - top + gap, b = $('.lead', el).getBoundingClientRect().top - top - gap;
    for (const s of [l, r]) { s.r = Math.min(s.r, (b - a) / 2); s.y = clamp(s.y, a + s.r, b - s.r); }
  } else {
    const s = kind === 'work' ? r : l, whole = !pose.b;
    if (portrait) {
      const roof = whole ? Math.max(s.y - s.r, head - 6) : s.y - s.r, floor = Math.min(s.y + s.r, box.t - gap - (whole ? s.r * .24 : 0));
      s.r = Math.min(s.r, (floor - roof) / 2); s.y = floor - s.r;
    } else if (kind === 'services') s.x = Math.min(s.x, box.l - gap * 1.5 - s.r * SIDE);
    else s.x = Math.max(s.x, box.r + gap * 1.5 + s.r * SIDE);
    if (whole) Object.assign(r, l);
  }
  out.l = put(pose.l, l); out.r = put(pose.r, r); return [out, box];
}

// The stone comes in two steps that look like one. First its edges are drawn on the empty page, at once and without 3D.
// When the stone is ready and the drawing is finished, the very same lines go on in 3D and the real stone
// grows inside them, see SPROUT. Its surface comes up right under the lines, which stay on it as cracks for good.
// The drawing has a thread of its own, or it would stutter while the stone is being built.
const DRAW = 1900, PAUSE = 700, INK = [22, 27, 38], few = Math.min(innerWidth, innerHeight) < 600, drawing = outline(CRYSTALS[few ? 'tall' : 'wide'], few ? 34 : 52), born = performance.now() + 120;
// While waiting, the stone rocks from side to side; both the drawing and the 3D stone ask here for the angle.
const swing = age => Math.sin(Math.max(0, age) / 1000 * .55) * .30;
function pencil(canvas, { strokes, gems, total, time, ink, page }) {
  const ctx = canvas.getContext('2d'), soft = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }; let v;
  return {
    view(next) { v = next; canvas.width = Math.round(v.W * v.dpr); canvas.height = Math.round(v.H * v.dpr); },
    draw(age) {
      const [px, py, size, ax, ay, az] = v.pose, y = ay + (v.still ? 0 : swing(age)), reach = (v.still ? 1 : soft(age / time)) * total;
      const [a, b, c, d, e, f] = [Math.cos(ax), Math.sin(ax), Math.cos(y), Math.sin(y), Math.cos(az), Math.sin(az)];
      const turn = p => [c * e * p[0] - c * f * p[1] + d * p[2], (a * f + b * e * d) * p[0] + (a * e - b * f * d) * p[1] - b * c * p[2], (b * f - a * e * d) * p[0] + (b * e + a * f * d) * p[1] + a * c * p[2]];
      const X = px * v.hw, Y = py * v.hh, put = p => { const near = v.far / (v.far - p[2] * size); return [((X + p[0] * size) * near / v.hw + 1) * v.W / 2, (1 - (Y + p[1] * size) * near / v.hh) * v.H / 2]; };
      ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); ctx.clearRect(0, 0, v.W, v.H); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // Thousands of short segments, so they are sorted into a few shades and every shade is drawn in one go
      const shades = new Map();
      for (const s of strokes) {
        const head = Math.min(1, (reach - s.from) / s.len), tail = Math.min(1, (reach - s.to) / s.len); if (head <= 0 && tail <= 0) continue;
        const N = s.dots.length - 1, spots = s.dots.map(d => turn(d.p)), whole = head + tail >= 1;
        const part = (a, b) => {
          for (let i = Math.floor(a * N); i < N && i / N < b; i++) {
            const at = k => spots[i].map((w, j) => w + (spots[i + 1][j] - w) * k), p = at(Math.max(0, a * N - i)), q = at(Math.min(1, b * N - i));
            const n = turn(s.dots[i].n), w = [-X - p[0] * size, -Y - p[1] * size, v.far - p[2] * size]; const look = soft(((n[0] * w[0] + n[1] * w[1] + n[2] * w[2]) / Math.hypot(...w) + .05) / .3);
            const key = Math.round((.07 + (.25 + .55 * s.w) * look) * 20); if (!shades.has(key)) shades.set(key, []); shades.get(key).push(put(p), put(q));
          }
        };
        if (whole) part(0, 1); else { if (head > 0) part(0, head); if (tail > 0) part(1 - tail, 1); }
      }
      const cracks = pick => { for (const [key, list] of shades) if (pick(key)) { ctx.strokeStyle = `rgb(${ink})`; ctx.globalAlpha = key / 20; ctx.lineWidth = 1.1; ctx.beginPath(); for (let i = 0; i < list.length; i += 2) { ctx.moveTo(...list[i]); ctx.lineTo(...list[i + 1]); } ctx.stroke(); } };
      // Crystals are solid: sides turned away are left out and the nearer ones cover those behind
      cracks(key => key <= 5); ctx.globalAlpha = 1; ctx.strokeStyle = '#4a86ec'; ctx.fillStyle = `rgb(${page})`; ctx.lineWidth = 1;
      const minus = (a, b) => a.map((w, i) => w - b[i]), middle = l => l[0].map((_, i) => l.reduce((n, p) => n + p[i], 0) / l.length), eye = [-X / size, -Y / size, v.far / size];
      const solid = gems.map(g => { const foot = g.foot.map(turn), waist = g.waist.map(turn), tip = turn(g.tip), mid = middle([...foot, ...waist]); return { g, foot, waist, tip, mid }; }).sort((a, b) => a.mid[2] - b.mid[2]);
      for (const { g, foot, waist, tip, mid } of solid) {
        const t = (reach - g.from) / g.len; if (t <= 0) continue;
        const edge = (a, b, k) => { if (k <= 0) return; ctx.moveTo(...put(a)); ctx.lineTo(...put(k < 1 ? a.map((w, i) => w + (b[i] - w) * k) : b)); };
        const sides = [[foot, []]]; for (let i = 0; i < 6; i++) { const n = (i + 1) % 6; sides.push([[foot[i], foot[n], waist[n], waist[i]], [[0, 1, t * 3], [0, 3, t * 1.8 - .1], [1, 2, t * 1.8 - .1], [3, 2, t * 4 - 1.8]]], [[waist[i], waist[n], tip], [[0, 1, t * 4 - 1.8], [0, 2, t * 2 - 1], [1, 2, t * 2 - 1]]]); }
        for (const [face, lines] of sides) {
          const p = minus(face[1], face[0]), q = minus(face[2], face[0]), c = middle(face), out = minus(c, mid), view = minus(eye, c); let n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
          if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map(w => -w); if (n[0] * view[0] + n[1] * view[1] + n[2] * view[2] <= 0) continue;
          ctx.beginPath(); face.forEach((w, i) => i ? ctx.lineTo(...put(w)) : ctx.moveTo(...put(w))); ctx.closePath(); ctx.fill();
          ctx.beginPath(); if (face === foot) foot.forEach((w, i) => edge(w, foot[(i + 1) % 6], t * 3)); else lines.forEach(([a, b, k]) => edge(face[a], face[b], k)); ctx.stroke();
        }
      }
      cracks(key => key > 5); ctx.globalAlpha = 1;
    },
  };
}
const FAR = HH / Math.tan(13 * Math.PI / 180), sheet = document.createElement('canvas'); sheet.id = 'sketch'; sheet.setAttribute('aria-hidden', 'true'); stone.before(sheet);
const sketch = (() => {
  const about = { ...drawing, time: DRAW, ink: INK, page: LIGHT }, epoch = performance.timeOrigin + born;
  if (sheet.transferControlToOffscreen && window.Worker) {
    const code = `const swing=${swing};${pencil};let p,live;const next=self.requestAnimationFrame?.bind(self)??(f=>setTimeout(f,16)),loop=()=>{p.draw(performance.timeOrigin+performance.now()-live);next(loop)};
onmessage=({data})=>{if(data.canvas){p=pencil(data.canvas,data.about);live=data.epoch}else{const first=!p.on;p.on=true;p.view(data);first?loop():p.draw(performance.timeOrigin+performance.now()-live)}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), hand = new Worker(url), canvas = sheet.transferControlToOffscreen();
    hand.postMessage({ canvas, about, epoch }, [canvas]);
    return { view: v => hand.postMessage(v), stop() { hand.terminate(); URL.revokeObjectURL(url); } };
  }
  const p = pencil(sheet, about); let raf = 0; const loop = () => { p.draw(performance.now() - born); raf = requestAnimationFrame(loop); };
  return { view(v) { p.view(v); cancelAnimationFrame(raf); loop(); }, stop: () => cancelAnimationFrame(raf) };
})();
function placeSketch() {
  if (!sheet.isConnected) return;
  measure(); const pose = fitPose(poseOf('hero'), scenes[0], 'hero')[0].l;
  sheet.style.cssText = `width:${W}px;height:${H}px`; sketch.view({ W, H, hw, hh: HH, far: FAR, dpr: Math.min(devicePixelRatio || 1, 2), pose, still: calm.matches });
}
function dropSketch() { sheet.classList.add('gone'); setTimeout(() => { sketch.stop(); sheet.remove(); }, 400); }
placeSketch(); document.fonts?.ready.then(placeSketch); addEventListener('resize', placeSketch);

// Building the scene is split into short steps, or the page would freeze while it is being read.
// A message comes back at once, while the browser holds repeated timers for 4 ms each.
const turn = new MessageChannel(), queue = []; turn.port1.onmessage = () => queue.shift()();
const breath = () => new Promise(r => { queue.push(r); turn.port2.postMessage(0); });

// The stone growing, as solid geometry all the way. Pieces of rock push out of the hollow, long first
// and then wide, in a wave from the crack to the far ends; the agate spreads from the edge of the hollow to the crust.
const SPROUT = {
  rock: ['uniform float uBuild; attribute vec4 aCell;', `{ float g=clamp((uBuild-aCell.w)/.38,0.,1.), far=1.-pow(1.-g,3.), wide=g*g*(3.-2.*g), turn=(1.-wide)*(fract(aCell.w*97.)-.5)*1.6;
 vec3 axis=normalize(aCell.xyz), v=transformed-aCell.xyz, along=axis*dot(v,axis), across=v-along; transformed=aCell.xyz+along*far+(across*cos(turn)+cross(axis,across)*sin(turn))*wide; }`],
  agate: ['uniform float uBuild; attribute vec4 aRim;', 'transformed=mix(aRim.xyz,transformed,aU<0.?smoothstep(.32,.62,uBuild):smoothstep(.26+aRim.w*.12,.66+aRim.w*.26,uBuild));'],
  crystal: ['uniform float uBuild; attribute float aHue;', 'transformed*=smoothstep(aHue*.2,.4+aHue*.2,uBuild);'],
};

async function start() {
  measure();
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

  const skin = surface(); skin.catch(() => {});
  const uni = { uTex: { value: null }, uGlow: { value: 0 }, uFocus: { value: 0 }, uPick: { value: 0 }, uBuild: { value: 1 }, uCut: { value: -1 }, uBurn: { value: 0 }, uWire: { value: 1 }, uPaper: { value: new T.Vector3() }, uWorn: { value: 1 }, uView: { value: new T.Vector3(1, 1, 1) } };
  const rock = grow => patch(new T.MeshStandardMaterial({ roughness: .82, metalness: 0 }), uni, { vert: V3 + (grow ? SPROUT.rock[0] : ''), vmain: V3M + (grow ? SPROUT.rock[1] : ''), frag: TRI, color: ROCK + 'diffuseColor.rgb=rockC;', rough: 'roughnessFactor=mix(.92,.46,smoothstep(.55,.9,B.tone));', normal: 'normal=normalize(normalMatrix*rockN);' });
  const agate = grow => patch(new T.MeshPhysicalMaterial({ roughness: .3, metalness: 0, clearcoat: .55, clearcoatRoughness: .12 }), uni, {
    vert: V3 + 'attribute float aU; varying float vU;' + (grow ? SPROUT.agate[0] : ''), vmain: V3M + 'vU=aU;' + (grow ? SPROUT.agate[1] : ''),
    frag: TRI + 'varying float vU; uniform float uGlow; float h1(float x){return fract(sin(x*91.7)*4375.5);}',
    color: ROCK + `float crust=smoothstep(.80,.86,vU+(A.h-.5)*.16), inn=1.-smoothstep(-.03,.03,vU);
 float q=clamp(vU,0.,1.)*17.+(A.h-.5)*2.6+(B.h-.5)*.30, i=floor(q), f=fract(q), aw=fwidth(q); float st=mix(h1(i),h1(i+1.),smoothstep(.62-aw,1.,f));
 vec3 ag=mix(vec3(.002,.009,.050),vec3(.008,.115,.72),smoothstep(.10,.72,st)); ag=mix(ag,vec3(.66,.82,1.),smoothstep(.80,1.,st)*.85);
 ag=mix(ag,vec3(.75,.87,1.),(1.-smoothstep(.0,.10,abs(vU-.06)))*.7); vec3 druse=mix(vec3(.003,.012,.06),vec3(.02,.16,.75),smoothstep(.3,.9,B.tone)); ag=mix(ag,druse,inn); diffuseColor.rgb=mix(ag,rockC,crust);`,
    rough: 'roughnessFactor=mix(mix(.24,.42,inn),.88,crust);', normal: 'normal=normalize(normalMatrix*normalize(mix(normalize(vON),rockN,max(crust,inn*.8)+.10)));', emit: 'totalEmissiveRadiance+=ag*(1.-crust)*uGlow*mix(.05,.16,inn);',
  });
  const rockMat = rock(false), cutMat = agate(false);
  const cryMat = patch(new T.MeshPhysicalMaterial({ roughness: .10, metalness: .62, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: .04 }), uni, {
    vert: 'uniform float uBuild; attribute float aTip, aAng, aHue, aWire; varying float vTip, vAng, vHue, vWire, vGrown;', vmain: 'vTip=aTip; vAng=aAng; vHue=aHue; vWire=aWire; vGrown=smoothstep(aHue*.2,.4+aHue*.2,uBuild); transformed*=mix(vGrown,1.,aWire);',
    frag: 'varying float vTip, vAng, vHue, vWire, vGrown; uniform float uGlow, uFocus, uPick; uniform vec3 uPaper;',
    // The drawn ones are blank as the page and fill up from root to tip, the small ones grow between them
    end: 'if(vWire>.5&&vTip>vGrown*1.02-.01) gl_FragColor.rgb=uPaper;',
    color: `vec3 cc=mix(vec3(.001,.006,.045),vec3(.008,.13,.82),smoothstep(.15,.95,vTip+(vHue-.5)*.35)); cc=mix(cc,vec3(.42,.68,1.),smoothstep(.62,1.05,vTip)*vHue*vHue*.85); diffuseColor.rgb=cc;
 float pick=mix(1.,.35+2.6*smoothstep(.2,.95,cos(vAng-uFocus)),uPick);`,
    emit: 'float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.); totalEmissiveRadiance+=cc*uGlow*pick*(.03+.34*vTip*vTip*vTip+.40*fr*vTip);',
  });

  // The strokes of the drawing again, as ribbons lying on the stone. With uWorn those on the rock turn from pencil lines
  // of constant width into cracks, which stay; with uWire those on the crystals thin out.
  const lineMat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -40 });
  patch(lineMat, uni, {
    vert: 'attribute vec3 aNext, aOut; attribute vec3 aPen; varying vec3 vPen; varying float vLook; uniform float uWorn, uWire; uniform vec3 uView;', vmain: 'vPen=aPen;',
    place: `vec4 ahead=projectionMatrix*modelViewMatrix*vec4(transformed+aNext*.01,1.); vec2 way=normalize((ahead.xy/ahead.w-gl_Position.xy/gl_Position.w)*uView.xy);
 vLook=smoothstep(-.05,.25,dot(normalize(normalMatrix*aOut),-normalize(mvPosition.xyz)));
 float unit=length(modelMatrix[0].xyz)*uView.y/4., wide=aPen.y>.5?1.-uWire:mix(1.1,max(1.,unit*(.008+.020*aPen.z*aPen.z)),uWorn);
 gl_Position.xy+=vec2(-way.y,way.x)*aPen.x*wide/uView.xy*gl_Position.w;`,
    frag: 'varying vec3 vPen; varying float vLook; uniform float uWorn;',
    color: `float across=1.-vPen.x*vPen.x; vec3 pen=mix(vec3(${INK.map(v => (((v / 255 + .055) / 1.055) ** 2.4).toFixed(4))}),vec3(.003,.004,.006),uWorn);
 diffuseColor=vPen.y>.5?vec4(.0685,.2384,.8388,1.):vec4(pen,mix(.07+(.25+.55*vPen.z)*vLook,(.45+.5*vPen.z)*across,uWorn));`,
  });
  function ribbons(side) {
    const a = { position: [], aNext: [], aOut: [], aPen: [] }, idx = [], gap = ({ p }) => (p[0] - crack(p[1], p[2])) * side;
    const lay = (dots, s) => dots.forEach(({ p, n }, i) => {
      const k = a.aPen.length / 3, last = i === dots.length - 1, q = dots[last ? i - 1 : i + 1].p, l = Math.hypot(...q.map((v, j) => v - p[j])) || 1, way = q.map((v, j) => (v - p[j]) / l * (last ? -1 : 1));
      for (const e of [-1, 1]) { a.position.push(...p); a.aNext.push(...way); a.aOut.push(...n); a.aPen.push(e, s.kind ?? 0, s.w); }
      if (!last) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    });
    for (const { foot, waist, tip, ...g } of drawing.gems) if (g.side === side) {
      const pen = (...dots) => lay(dots.map(p => ({ p, n: [0, 0, 1] })), { kind: 1, w: 1 }), ring = l => l.forEach((p, i) => pen(p, l[(i + 1) % 6]));
      ring(foot); ring(waist); foot.forEach((p, i) => { pen(p, waist[i]); pen(waist[i], tip); });
    }
    for (const s of drawing.strokes) {
      // A crack that crosses the split is shared between the halves
      let run = []; const flush = () => { if (run.length > 1) lay(run, s); run = []; };
      s.dots.forEach((d, i) => {
        const b = s.dots[i + 1], g = gap(d); if (g >= 0) run.push(d); if (!b) return; const h = gap(b);
        if (g >= 0 !== h >= 0) { const t = g / (g - h), c = { p: d.p.map((v, j) => mix(v, b.p[j], t)), n: d.n }; run.push(c); if (g >= 0) flush(); }
      }); flush();
    }
    const g = new T.BufferGeometry(); for (const [name, list] of Object.entries(a)) g.setAttribute(name, new T.BufferAttribute(new Float32Array(list), 3)); g.setIndex(idx);
    const m = new T.Mesh(g, lineMat); m.renderOrder = 4; m.frustumCulled = false; return m;
  }

  await new Promise(r => setTimeout(r));
  const shells = await shell(small ? 72 : 104), geo = crystalGeo(), COUNT = CRYSTALS[small ? 'tall' : 'wide'];
  // At the top of the page the stone takes over from its drawing; anywhere else it turns and closes as it comes in.
  const top = scrollY < innerHeight * .5, sprouts = top && !calm.matches;
  const halves = [];
  for (const side of [-1, 1]) {
    await breath();
    const g = new T.Group(), add = m => { m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    add(new T.Mesh(shells.whole(side), rockMat)); await breath(); const young = sprouts && await shells.chunks(side, PIECES[portrait ? 'tall' : 'wide']); add(new T.Mesh(cut(side, small ? 70 : 110), cutMat));
    const cry = add(new T.InstancedMesh(geo.clone(), cryMat, COUNT)), ang = new Float32Array(COUNT), hue = new Float32Array(COUNT), wire = new Float32Array(COUNT);
    const up = new T.Vector3(0, 1, 0), m = new T.Matrix4(), q = new T.Quaternion(), qs = new T.Quaternion();
    const all = crystals(side, COUNT); all.map((c, i) => [c.l * c.w, i]).sort((p, q) => q[0] - p[0]).slice(0, few ? 34 : 52).forEach(([, i]) => { wire[i] = 1; });
    all.forEach((c, i) => {
      const n = new T.Vector3(...c.n); q.setFromUnitVectors(up, n); qs.setFromAxisAngle(up, c.turn); q.multiply(qs);
      cry.setMatrixAt(i, m.compose(new T.Vector3(...c.p).addScaledVector(n, -.025), q, new T.Vector3(c.w, c.l + .025, c.w))); ang[i] = c.a; hue[i] = c.hue;
    });
    cry.geometry.setAttribute('aAng', new T.InstancedBufferAttribute(ang, 1)); cry.geometry.setAttribute('aHue', new T.InstancedBufferAttribute(hue, 1)); cry.geometry.setAttribute('aWire', new T.InstancedBufferAttribute(wire, 1)); cry.frustumCulled = false;
    const lamp = new T.PointLight(0x4d8dff, 0, 3, 1.6); lamp.position.set(side * .02, .05, 0); g.add(lamp); scene.add(g);
    halves.push({ g, side, lamp, young, whole: g.children[0].geometry }); g.add(ribbons(side));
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

  // Once whole, the stone splits by itself: a burning cut runs down the crack, the halves fly apart and settle.
  const SWEEP = .09, BURST = .66, SNAP = .07, PULL = 7.5, PEAK = 2.3, blow = { t: sprouts ? 0 : 9, split: 1, open: 0, y: 0, heat: 0, flash: 0, jolt: 0 };
  function forge() {
    const g = new T.Group(), loop = Array.from({ length: SEG + 1 }, (_, i) => face(1, i / SEG * TAU, 1)), ys = loop.map(v => v[1]), hi = Math.max(...ys), lo = Math.min(...ys);
    const pos = [], cutAt = [], idx = [], burn = new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    loop.forEach(([x, y, z], i) => { for (const e of [-1, 1]) { pos.push(x + e * .22, y * 1.01, z * 1.01); cutAt.push(e, (hi - y) / (hi - lo)); } if (i < SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); sg.setAttribute('aCut', new T.BufferAttribute(new Float32Array(cutAt), 2)); sg.setIndex(idx);
    const seam = new T.Mesh(sg, patch(burn, uni, {
      vert: 'attribute vec2 aCut; varying vec2 vCut; varying float vFront;', vmain: 'vCut=aCut; vFront=(modelViewMatrix*vec4(position,1.)).z-modelViewMatrix[3].z;',
      frag: 'varying vec2 vCut; varying float vFront; uniform float uCut, uBurn;',
      color: `float past=uCut-vCut.y, hot=exp(-max(past,0.)*5.), d=abs(vCut.x), core=1.-smoothstep(.0,.07+.15*hot,d), halo=pow(1.-d,2.2);
 diffuseColor=vec4(mix(vec3(.0,.10,1.),vec3(.62,.84,1.),core),uBurn*smoothstep(0.,.03,past)*min(1.,core+halo*(.6+.4*hot))*smoothstep(-.05,.15,vFront));`,
    }));
    seam.renderOrder = 5; seam.frustumCulled = false; g.add(seam); scene.add(g); return { g, hi, lo, deep: Math.max(...loop.map(v => v[2])) };
  }
  const strike = sprouts && forge(), shards = strike && scatter();
  // What breaks off falls: it flies out of the crack, bounces off the stone and the floor, rolls, comes to rest lying down and stays there.
  function scatter() {
    const n = small ? 56 : 110, r = rng(77), geo = crystalGeo(), tone = new T.Color(), GRAVITY = 9, FLOOR = strike.lo; geo.center(); geo.computeBoundingBox();
    const thick = geo.boundingBox.max.x, half = geo.boundingBox.max.y;
    const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: .3, metalness: .2, side: T.DoubleSide }), n);
    const under = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: blob([[0, `rgba(10,16,30,${portrait ? .95 : .6})`], [.4, `rgba(10,16,30,${portrait ? .5 : .28})`], [1, 'rgba(10,16,30,0)']]), transparent: true, depthWrite: false, toneMapped: false }), n);
    mesh.castShadow = mesh.receiveShadow = true;
    const parts = Array.from({ length: n }, (_, i) => {
      const [x, y, z] = face(1, (r() - .5) * 2.7 + Math.PI / 2, 1), early = i % 5 === 0, rock = r() < .42, size = .006 + .023 * r() ** 2.8, push = (early ? .6 : 1) * (1.6 - size * 18), way = r() < .5 ? -1 : 1;
      mesh.setColorAt(i, tone.set(rock ? [0x23272f, 0x343a44, 0x4a505b][Math.floor(r() * 3)] : [0x0f46d8, 0x2a6cff, 0x7fb2ff][Math.floor(r() * 3)]));
      return {
        at: early ? (strike.hi - y) / (strike.hi - strike.lo) * SWEEP : BURST + .05 * r(), wide: size * (rock ? 1.45 : 1), thin: rock ? .6 + .4 * r() : 1, long: size * (rock ? 2 + 1.2 * r() : 3 + 2.6 * r()), spring: .22 + .22 * r(), live: false, still: (r(), r(), false), // two numbers skipped: they keep the scatter as it was picked

        p: new T.Vector3(x, y, z), v: new T.Vector3(way * (.12 + 1.15 * r() ** 1.4) * push, (.2 + 2.2 * r() ** 1.4) * push, (.1 + .5 * r()) * push),
        q: new T.Quaternion().setFromEuler(new T.Euler(r() * TAU, r() * TAU, r() * TAU)), w: new T.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(26),
      };
    });
    [mesh, under].forEach(m => { m.frustumCulled = false; m.visible = true; scene.add(m); }); under.renderOrder = 1;
    const axis = new T.Vector3(), flat = new T.Vector3(), turn = new T.Quaternion(), none = new T.Quaternion();
    const lean = c => { axis.set(0, 1, 0).applyQuaternion(c.q); return thick * c.wide + Math.abs(axis.y) * Math.max(0, half * c.long - thick * c.wide); };
    function step(c, h) {
      const { p, v, w } = c; v.y -= GRAVITY * h; v.multiplyScalar(Math.exp(-.35 * h)); v.z *= Math.exp(-2.5 * h); if (Math.abs(p.x) > .9) v.x *= Math.exp(-5 * h); p.addScaledVector(v, h);
      const speed = w.length(); if (speed > .01) c.q.premultiply(turn.setFromAxisAngle(axis.copy(w).divideScalar(speed), speed * h));
      // The stone itself, close to an egg: whatever lands on it slides off
      flat.set(p.x / .96, p.y / strike.hi, p.z / strike.deep); const deep = flat.length();
      if (deep < .98) { p.multiplyScalar(.98 / deep); flat.set(p.x / .92, p.y / strike.hi ** 2, p.z / strike.deep ** 2).normalize(); const into = v.dot(flat); if (into < 0) v.addScaledVector(flat, -into * (1 + c.spring * .6)); }
      const low = FLOOR + lean(c); if (p.y > low) return;
      p.y = low; const hard = -v.y; v.y = hard > .45 ? hard * c.spring : 0; const grip = v.y ? .6 : Math.exp(-8 * h); v.x *= grip; v.z *= grip;
      // On the floor it rolls the way it moves and tips over onto its side
      const roll = 1 / Math.max(.02, thick * c.wide * 2); flat.set(v.z * roll, w.y * .5, -v.x * roll).clampLength(0, 22); w.lerp(flat, v.y ? .5 : 1 - Math.exp(-14 * h));
      axis.set(0, 1, 0).applyQuaternion(c.q); flat.set(axis.x, 0, axis.z); if (flat.lengthSq() < 1e-4) flat.set(1, 0, 0);
      turn.setFromUnitVectors(axis, flat.normalize()); c.q.premultiply(turn.slerp(none, Math.exp(-(v.y ? 2 : 12) * h))).normalize();
      if (!v.y && Math.hypot(v.x, v.z) < .02 && Math.abs(axis.y) < .02) { c.still = true; v.set(0, 0, 0); }
    }
    // A stone high on the screen, as on a phone, is level with the eye and its floor would be seen edge on. The floor then
    // leans to the viewer, about the point the stone stands on, just enough to be looked at from above.
    const floor = new T.Quaternion(), lying = new T.Quaternion(), side = new T.Vector3(1, 0, 0); let seen = -1, over = false, tip = -1;
    return (dt, t, s, show) => {
      if (over) return;
      const moving = parts.some(c => c.live && !c.still), fresh = t < 9 && parts.some(c => !c.live && t > c.at);
      mesh.visible = under.visible = show > 0 && (seen < 0 || parts.some(c => c.live) || fresh);
      for (const m of [mesh, under]) { m.position.set((s.l[0] + s.r[0]) / 2 * hw, (s.l[1] + s.r[1]) / 2 * HH, 0); m.scale.setScalar(s.l[2]); }
      const want = Math.max(0, (portrait ? .24 : .15) - Math.atan2(-(mesh.position.y + FLOOR * s.l[2]), DIST)), was = tip; tip = tip < 0 || !seen ? want : tip + (want - tip) * (1 - Math.exp(-dt * 6));
      if (!moving && !fresh && show === seen && Math.abs(tip - was) < 1e-4) return;
      seen = show; const n = Math.max(1, Math.ceil(dt * 120)); let left = t < 9;
      parts.forEach((c, i) => {
        if (!c.live && t < 9 && t > c.at) { c.live = true; c.p.applyQuaternion(strike.g.quaternion); c.v.applyQuaternion(strike.g.quaternion); }
        if (c.live && !c.still) for (let k = 0; k < n; k++) if (!c.still) step(c, dt / n);
        const k = c.live ? show : 0; if (c.live) left = true;
        const high = c.p.y - FLOOR, soft = k * clamp(1 - high / .7) * 3.8 * c.wide;
        const low = clamp(1 - high / .7), y = c.p.y - c.p.z * Math.sin(tip) * low; floor.setFromAxisAngle(side, tip * low);
        mesh.setMatrixAt(i, mt.compose(mp.set(c.p.x, y, c.p.z), lying.multiplyQuaternions(floor, c.q), ms.set(c.wide * k, c.long * k, c.wide * c.thin * k)));
        under.setMatrixAt(i, mt.compose(mp.set(c.p.x + (portrait ? c.wide * .5 : 0), FLOOR + .002 - c.p.z * Math.sin(tip) * low, c.p.z), floor, ms.set(soft, 1, soft)));
      });
      mesh.instanceMatrix.needsUpdate = under.instanceMatrix.needsUpdate = true;
      if (!left) { over = true; [mesh, under].forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); m.dispose(); }); }
    };
  }
  function endStrike() { blow.t = 9; blow.open = blow.heat = blow.flash = blow.jolt = 0; if (strike && strike.g.parent) { scene.remove(strike.g); strike.g.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); } halves.forEach(({ side, lamp }) => lamp.position.set(side * .02, .05, 0)); }
  function hit(dt) {
    if (blow.t >= 9) { blow.split += (1 - blow.split) * (1 - Math.exp(-dt * 6)); return; }
    if (build === 1) { if (!blow.t) wake(); blow.t += dt; }
    const t = blow.t - .12, run = clamp(t / SWEEP), u = t - BURST, fade = 1 - smooth(clamp(u / .12)); if (u > 1.4) { endStrike(); return; }
    // Closed and still, then torn apart in a few frames and at once drawn back to the usual gap with a soft landing
    blow.split = u < 0 ? 0 : u < SNAP ? PEAK * (1 - (1 - u / SNAP) ** 3) : 1 + (PEAK - 1) * (1 + (u - SNAP) * PULL * .5) * Math.exp((SNAP - u) * PULL); blow.open = Math.max(0, blow.split - 1);
    blow.y = mix(strike.hi, strike.lo - .15, run * run * (2.2 - 1.2 * run)); blow.heat = t < 0 ? 0 : (u < 0 ? mix(1, .55, clamp((t - SWEEP) / .2)) : 1.5 * fade);
    blow.flash = t < 0 ? 0 : 7 * smooth(clamp((t - .1) / .3)) * (u < 0 ? 1 : 1.7 * Math.exp(-u * 4)); blow.jolt = u >= 0 ? Math.sin(u * 105) * .022 * Math.exp(-u * 13) : 0;
    uni.uCut.value = t < 0 ? -1 : (strike.hi - blow.y) / (strike.hi - strike.lo); uni.uBurn.value = fade * (.95 + .05 * Math.sin(t * 9));
  }

  let quality = 1, slow = 0, frames = -150, before = 0, tune = true;
  let shown = null, stale = false, was = '';
  let keys = [], ratio = 0, jaws = null, quiet = [];
  function fitMenu() {
    if (!phone.matches) { jaws = null; return; }
    const list = links[0].offsetTop, end = nav.lastElementChild, low = end.offsetTop + end.offsetHeight, r = Math.min(W * .56, H * .3), s = r / (H / 4) / REACH, y = v => 1 - v / H * 2;
    jaws = { l: [.20, y(list - 26 - r), s, .30, -1.30, .30], r: [-.20, y(low + 26 + r), s, -.30, 1.30, .30], o: .02, b: .5, k: 0 };
    jaws.box = { l: 0, r: W * .8, t: list, b: low };
  }
  function layout() {
    canvas.parentNode.style.height = 0; measure(); track = Math.min(contact.offsetTop, root.scrollHeight - H); canvas.parentNode.style.height = `${track + H}px`;
    const max = root.scrollHeight - innerHeight, fitted = scenes.map(el => fitPose(poseOf(el.dataset.scene, el.classList.contains('many') ? 1 : 0), el, el.dataset.scene));
    keys = scenes.map((el, i) => [Math.min(el.offsetTop, max), fitted[i][0]]); quiet = fitted.map(f => f[1]);
    fitMenu();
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
  const up = new T.Vector3(0, 1, 0), eu = new T.Euler(0, 0, 0, 'XYZ'), off = new T.Vector3(), mt = new T.Matrix4(), mq = new T.Quaternion(), ms = new T.Vector3(), mp = new T.Vector3();
  let sy = scrollY, last = 0, clock = 0, dark = night, focus = 0, pick = 0, askOpen = 0, pace = 1, live = 0;
  // Shadows are drawn with a material of their own, which has to grow in step with the visible one.
  const cast = (kind, vert = '') => patch(new T.MeshBasicMaterial(), uni, { vert: vert + SPROUT[kind][0], vmain: SPROUT[kind][1] });
  const skins = sprouts ? [[rock(true), cast('rock')], [agate(true), cast('agate', 'attribute float aU;')], [cryMat, cast('crystal')]] : [];
  const wear = young => skins.forEach(([m, shadow], i) => halves.forEach(half => {
    const mesh = half.g.children[i]; mesh.material = young ? m : [rockMat, cutMat, cryMat][i]; mesh.customDepthMaterial = young ? shadow : undefined;
    if (!i) { mesh.geometry = young ? half.young : half.whole; if (!young) half.young.dispose(); }
  }));
  let build = skins.length ? 0 : 1, intro = calm.matches || top ? 1 : 0;

  // Poses are kept as seen on the screen. Where the page carries the canvas itself, that part of the way is left out of the drawing.
  const raise = (s, d) => { if (!d) return s; const up = p => p.map((v, i) => i === 1 ? v + d / H * 2 : v); return { ...s, l: up(s.l), r: up(s.r) }; };
  const lifted = s => raise(s, Math.max(0, scrollY - contact.offsetTop)); let track = 0;
  const blend = (a, b, t) => { const v = (p, q) => p.map((x, i) => mix(x, q[i], t)); return { l: v(a.l, b.l), r: v(a.r, b.r), o: mix(a.o, b.o, t), b: mix(a.b, b.b, t), k: mix(a.k, b.k, t) }; };
  // The drawing around the growing stone: outlines of crystals go as the crystals fill them, lines on the rock settle into cracks
  function paintBuild() { uni.uWire.value = smooth(clamp((build - .2) / .4)); uni.uWorn.value = smooth(clamp((build - .5) / .5)); uni.uPaper.value.set(...LIGHT.map((v, i) => mix(v, DARK[i], night) / 255)); }
  function endBuild() { build = 1; uni.uWire.value = uni.uWorn.value = 1; wear(false); }
  let running = false;
  function run() { if (running || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  function frame(now) {
    if (document.hidden || project.covers) { running = false; return; }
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
    sy = trip.on ? scrollY : sy + (scrollY - sy) * ease(9); if (canvas.classList.contains('ready')) { if (build < 1) { wake(); build = Math.min(1, build + dt / 2.8 * (scrollY > 2 || menu.on ? 6 : 1)); if (build === 1) endBuild(); } intro += (1 - intro) * ease(1.9); live += (1 - live) * ease(1.2); }
    dark += (night - dark) * ease(18);
    if (!still) { mouse.tx += (mouse.x * live - mouse.tx) * ease(3); mouse.ty += (mouse.y * live - mouse.ty) * ease(3); }
    if (trip.on && !trip.from) trip.from = shown ?? sample(sy);
    const page = trip.on ? blend(trip.from, sample(trip.to), trip.e) : lifted(sample(sy)), top = contact.offsetTop, free = trip.on || menu.e > 0, s = menu.e && jaws ? blend(page, jaws, menu.e) : free ? page : raise(page, -Math.max(0, scrollY - track)); shown = page; canvas.classList.toggle('free', free);
    const near = clamp(1 - (top - sy) / (H * .5)); ask.flash *= still ? 0 : Math.exp(-dt * 1.6); askOpen += (near * (ask.fill * .20 + ask.flash * .16) - askOpen) * ease(3.5);
    const whole = 1 - clamp(s.b * 3), dx = (mouse.x - s.l[0]) * hw, dy = (mouse.y - s.l[1]) * HH;
    mouse.near += ((mouse.on && !still ? live * Math.exp(-(dx * dx + dy * dy) / (s.l[2] * s.l[2]) * .9) : 0) - mouse.near) * ease(4);
    if (blow.t < 9 && whole < .98) endStrike(); hit(dt); const open = (s.o + askOpen + whole * (mouse.near * .085 + (1 - intro) * .55 + (still ? 0 : .006 * Math.sin(clock * .9)))) * mix(1, blow.split, whole);
    const tilt = build < 1 ? swing(now - born) * (1 - smooth(build)) : 0;
    halves.forEach(({ g, side, lamp }) => {
      const p = side < 0 ? s.l : s.r, sway = still ? 0 : Math.sin(clock * .35 + (1 - whole) * side) * .07;
      eu.set(p[3] - mouse.ty * .10, p[4] + mouse.tx * .16 + sway + (1 - intro) * 1.1 + tilt, p[5]); g.quaternion.setFromEuler(eu);
      off.set(side * open * p[2], 0, 0).applyQuaternion(g.quaternion);
      g.position.set(p[0] * hw, p[1] * HH + (still ? 0 : Math.sin(clock * .6 + (1 - whole) * side) * .022), 0).add(off); g.scale.setScalar(p[2] * mix(.86, 1, intro));
      if (blow.t < 9) { g.position.x += blow.jolt * p[2]; g.quaternion.multiply(mq.setFromAxisAngle(up, side * .05 * blow.open)); lamp.position.set(side * mix(.02, .16, blow.heat), blow.heat ? mix(blow.y, 0, clamp((blow.t - .12 - SWEEP) / .1)) : .05, blow.heat ? 1.5 : 0); }
      lamp.intensity = (.35 + 1.1 * dark) * p[2] * p[2] * (.35 + clamp(open * 9 + s.b) + blow.flash * .35 + blow.heat * 11);
    });
    if (blow.t < 9) { strike.g.position.copy(halves[0].g.position).add(halves[1].g.position).multiplyScalar(.5); strike.g.quaternion.setFromEuler(eu); strike.g.scale.setScalar(s.l[2]); }
    if (shards) shards(dt, blow.t < 9 ? blow.t - .12 : 9, s, smooth(clamp((whole - .7) / .3)) * (1 - dark));
    uni.uBuild.value = build; if (build < 1) paintBuild(); uni.uView.value.set(W, H, 1); uni.uGlow.value = mix(1.3, 1.25, dark) + blow.flash + ask.flash * near * 5; pick += ((active < 0 ? 0 : 1) - pick) * ease(5); uni.uPick.value = s.k * pick; const goal = active < 0 ? focus : mix(2.2, -2.2, active / (items.length - 1)); focus += (goal - focus) * ease(3.2); uni.uFocus.value = focus;
    const cx = (s.l[0] + s.r[0]) / 2 * hw * (1 - s.k) + s.l[0] * hw * s.k, cy = (s.l[1] + s.r[1]) / 2 * HH, cs = Math.max(s.l[2], .55);
    const calmBox = menu.on && jaws ? jaws.box : quiet[stage], drift = menu.on ? 0 : scrollY - scenes[stage].offsetTop;
    bits.forEach((c, i) => {
      const e = clamp(s.b * 1.4 - c.z * .4), a = c.a + clock * .035 * c.v + sy * .00022, rad = c.r * e * cs * 1.15;
      mp.set(cx + Math.cos(a) * rad * 1.5, cy + c.y * e * HH * .8, Math.sin(a) * rad - .5); mq.setFromAxisAngle(c.ax, clock * .3 * c.v + i);
      const near = DIST / (DIST - mp.z), x = (mp.x / hw * near + 1) * W / 2, y = (1 - mp.y / HH * near) * H / 2 + drift;
      const away = calmBox ? Math.hypot(Math.max(calmBox.l - x, 0, x - calmBox.r), Math.max(calmBox.t - y, 0, y - calmBox.b)) : 99;
      c.q = mix(c.q ?? 1, clamp((away - 12) / 40), ease(6)); ms.setScalar(c.s * e * c.q * (portrait ? .7 : 1)); crumbs.setMatrixAt(i, mt.compose(mp, mq, ms));
    }); crumbs.instanceMatrix.needsUpdate = true;
    dust.material.opacity = .55 * dark; dust.rotation.y = clock * .012; dust.position.y = sy * .00012;
    // On a phone the shadow is where the leaning floor is, right under the shards
    shade.position.x = s.l[0] * hw * 1.05; shade.position.y = portrait ? (s.l[1] * HH - s.l[2] * 1.26) * (DIST - shade.position.z) / DIST : s.l[1] * HH - s.l[2] * 1.18; shade.scale.set(s.l[2] * 3, s.l[2] * (portrait ? .52 : .42), 1); shade.material.opacity = (1 - dark) * whole * smooth(build);
    scene.environmentIntensity = mix(1.0, .62, dark); key.intensity = mix(3.4, 2.6, dark); rim.intensity = mix(.6, 5, dark);
    R.render(scene, cam);
    if (idle && pace < .01 && !trip.on && Math.abs(scrollY - sy) < .5) { running = false; return; }
    requestAnimationFrame(frame);
  }
  layout(); addEventListener('resize', layout); document.fonts?.ready.then(layout); new ResizeObserver(layout).observe($('main'));
  uni.uTex.value = await skin;
  if (skins.length) { wear(true); uni.uBuild.value = 0; uni.uWire.value = uni.uWorn.value = 0; }
  await R.compileAsync(scene, cam); R.render(scene, cam);
  // The drawing is always finished first, and stays for a moment
  while (build < 1 && scrollY < 2 && !menu.on && performance.now() < born + DRAW + PAUSE) await new Promise(r => setTimeout(r, 16));
  // Let one frame put everything in its place while the canvas is still hidden.
  life.start = run; wake(); await new Promise(requestAnimationFrame);
  if (build < 1 && scrollY < 2 && !menu.on) canvas.classList.add('build'); else { blow.split = 1; endBuild(); endStrike(); }
  canvas.classList.add('ready'); wake(); requestAnimationFrame(() => requestAnimationFrame(dropSketch));
  setTimeout(() => canvas.classList.remove('build'), 1700);
  // The materials of the grown stone are prepared while it grows
  if (build < 1) { const g = new T.Group(); halves.forEach(h => [[h.whole, rockMat], [h.g.children[1].geometry, cutMat]].forEach(([a, m]) => { const q = new T.Mesh(a, m); q.castShadow = q.receiveShadow = true; g.add(q); })); R.compileAsync(g, cam, scene); }
}
requestAnimationFrame(() => setTimeout(() => start().catch(e => { console.error(e); $('#stone').remove(); }), 60));
