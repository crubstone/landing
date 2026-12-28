// Камень на чистом WebGL2: выпуклая глыба, расколотая на ячейки Вороного.
const root = document.documentElement, body = document.body;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
root.classList.add('js');

/* ---------- Геометрия ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return a.map(v => v / l); };
const mean = vs => vs.reduce((s, v) => add(s, v, 1 / vs.length), [0, 0, 0]);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function clip(faces, n, d, outer) {
  const out = [], cut = [];
  for (const f of faces) {
    const v = [];
    f.v.forEach((a, i) => {
      const b = f.v[(i + 1) % f.v.length], da = dot(n, a) - d, db = dot(n, b) - d;
      if (da <= 0) v.push(a);
      if (da * db < 0) { const p = add(a, sub(b, a), da / (da - db)); v.push(p); cut.push(p); }
    });
    if (v.length > 2) out.push({ ...f, v });
  }
  const pts = cut.filter((p, i) => !cut.slice(0, i).some(q => len(sub(p, q)) < 1e-5));
  if (pts.length > 2) {
    const c = mean(pts), u = norm(sub(pts[0], c)), w = cross(n, u);
    pts.sort((a, b) => Math.atan2(dot(sub(a, c), w), dot(sub(a, c), u)) - Math.atan2(dot(sub(b, c), w), dot(sub(b, c), u)));
    out.push({ v: pts, n, d, outer });
  }
  return out;
}
function cube(s) {
  const out = [];
  for (let k = 0; k < 3; k++) for (const g of [-1, 1]) {
    const n = [0, 0, 0]; n[k] = g;
    const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [0, 0, 0]; p[k] = g * s; p[(k + 1) % 3] = a * s; p[(k + 2) % 3] = b * s; return p; });
    out.push({ v, n, d: s, outer: 1 });
  }
  return out;
}
const CELLS = 18;
function build(seed) {
  const r = rng(seed), hull = [], N = 44;
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + .5) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y);
    const n = norm([q * Math.cos(a) + (r() - .5) * .5, y + (r() - .5) * .5, q * Math.sin(a) + (r() - .5) * .5]);
    hull.push([n, (.84 + r() * .16) * Math.hypot(n[0] * 1.16, n[1] * .94, n[2])]);
  }
  const seeds = Array.from({ length: CELLS }, () => { const v = norm([r() - .5, r() - .5, r() - .5]); return v.map(x => x * (.25 + .55 * r())); });
  const data = [], cells = [];
  seeds.forEach((s, i) => {
    let f = cube(2);
    seeds.forEach((q, j) => { if (j !== i) { const n = norm(sub(q, s)); f = clip(f, n, dot(n, add(s, sub(q, s), .5)), 0); } });
    for (const [n, d] of hull) f = clip(f, n, d, 1);
    if (f.length < 4) return;
    const c = mean(f.flatMap(x => x.v)), id = cells.length;
    cells.push({ c, axis: norm([r() - .5, r() - .5, r() - .5]), spin: .5 + r(), lag: .6 + r() * .8, ex: calm.matches ? 0 : 3 + r() * 2, vx: 0, ring: 0, vr: 0 });
    for (const face of f) {
      const m = mean(face.v);
      face.v.forEach((a, k) => {
        const b = face.v[(k + 1) % face.v.length], e = sub(b, a);
        if (len(e) < 1e-5) return;
        const h = len(cross(e, sub(m, a))) / len(e);
        const rind = f.some(o => o !== face && o.outer && Math.abs(dot(o.n, a) - o.d) < 1e-4 && Math.abs(dot(o.n, b) - o.d) < 1e-4) ? 1 : 0;
        for (const [p, w] of [[a, 0], [b, 0], [m, h]]) data.push(...p, ...face.n, id, face.outer, w, rind);
      });
    }
  });
  return { data: new Float32Array(data), cells };
}

/* ---------- Шейдеры ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 k;
uniform mat3 uR[${CELLS}]; uniform vec4 uP[${CELLS}]; uniform vec3 uC[${CELLS}]; uniform vec2 uF;
out vec3 vP, vW, vN; out vec3 vK; flat out mat3 vR; flat out float vO;
void main(){ int i=int(k.x+.5); mat3 R=uR[i]; vec3 w=uP[i].xyz+R*(p-uC[i])*uP[i].w;
 vP=p; vW=w; vN=R*n; vK=k.yzw; vR=R; vO=k.x;
 float z=7.-w.z; gl_Position=vec4(w.xy*uF,(z*1.02-1.)*1.,z); }`;
const FS = `#version 300 es
precision highp float;
in vec3 vP, vW, vN; in vec3 vK; flat in mat3 vR; flat in float vO; out vec4 o;
uniform vec3 uA,uB,uD,uSky; uniform float uSeed,uOpen;
float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*9.1+1.)*.08; }
float h1(float x){ return fract(sin(x*91.7+uSeed*7.3)*4375.5); }
float box(vec3 d,vec3 c,float a,float b){ return smoothstep(a,b,dot(d,normalize(c))); }
vec3 env(vec3 d){ vec3 c=mix(uSky*.12,uSky*.75,smoothstep(-.6,.9,d.y));
 c+=vec3(2.4)*box(d,vec3(-.6,1.,.55),.86,.93); c+=vec3(1.2)*box(d,vec3(1.,.15,.35),.93,.97); return c; }
vec3 bands(vec3 p){
 vec3 q=p+.32*(vec3(ns(p*1.7+uSeed),ns(p*1.7+9.+uSeed),ns(p*1.7+21.+uSeed))-.5)+.05*(ns(p*7.)-.5);
 float d=9.; for(int i=0;i<6;i++){ float f=float(i); vec3 c=vec3(h1(f+1.),h1(f+11.),h1(f+23.))*1.9-.95;
  float e=length(q-c)*(1.+.5*h1(f+31.)); float k=max(.16-abs(d-e),0.)/.16; d=min(d,e)-k*k*.04; }
 float t=d*13., i=floor(t), f=fract(t), w=fwidth(t);
 float tone=mix(h1(i+50.),h1(i+51.),smoothstep(.72-w,1.,f));
 tone+=.13*sin(t*17.+h1(i)*6.)*(1.-smoothstep(.05,.22,w));
 vec3 c=mix(uA,uB,smoothstep(.0,.55,tone)); return mix(c,uD,smoothstep(.62,1.05,tone)*.85); }
void main(){
 vec3 n=normalize(vN), v=normalize(vec3(0,0,7)-vW), col; float outer=vK.x, e=vK.y;
 float rag=ns(vP*13.)*.05+ns(vP*31.)*.018;
 float rock=max(outer, vK.z*(1.-smoothstep(.0,.012,e-rag-.012)));
 vec3 L=normalize(vec3(-.55,.9,.75));
 if(rock>.5){
  vec3 s=vP*5.5; float b0=fb(s); vec2 q=vec2(.06,0.);
  vec3 g=vec3(fb(s+q.xyy)-b0,fb(s+q.yxy)-b0,fb(s+q.yyx)-b0)/q.x;
  n=normalize(n-vR*g*.42);
  float grit=ns(vP*62.);
  vec3 a=mix(vec3(.10,.105,.11),vec3(.40,.405,.40),smoothstep(.25,.75,b0))*(.72+.5*grit);
  a=mix(a,uB*.45,.16*smoothstep(.55,.75,ns(vP*3.+4.)));
  a+=outer*.10*(1.-smoothstep(.0,.02,e));
  float df=max(dot(n,L),0.), side=max(dot(n,normalize(vec3(1.,.1,.4))),0.);
  col=a*(df*1.75+side*.45+uSky*(.30+.28*n.y));
  col*=mix(1.,.35,(1.-outer)*(1.-uOpen));
  if(outer>.5&&vK.z<.5) col*=mix(.35,1.,smoothstep(.0,.012,e));
 } else {
  vec3 a=bands(vP); vec3 r=reflect(-v,n+.012*(ns(vP*24.)-.5));
  float fr=.045+.6*pow(1.-max(dot(n,v),0.),5.);
  col=a*(.42+.95*max(dot(n,L),0.)+.35*max(dot(n,v),0.))+env(r)*fr;
  col*=mix(.12,1.,uOpen);
 }
 col=col/(1.+col*.18);
 o=vec4(pow(max(col,0.),vec3(1./2.2)),1.);
}`;

/* ---------- Рендер ---------- */
const MIN = {
  malachite: { name: 'малахит', a: [.002, .055, .034], b: [.006, .27, .155], d: [.36, .83, .55], sky: [.72, .92, .82] },
  lapis: { name: 'лазурит', a: [.004, .014, .10], b: [.014, .085, .50], d: [.46, .64, 1.0], sky: [.74, .83, 1.0] },
  carnelian: { name: 'сердолик', a: [.11, .010, .003], b: [.60, .072, .014], d: [1.0, .50, .26], sky: [1.0, .85, .76] },
  rhodonite: { name: 'родонит', a: [.09, .006, .022], b: [.55, .040, .135], d: [1.0, .50, .62], sky: [1.0, .82, .87] },
};
let mineral = 'malachite', colors = structuredClone(MIN.malachite);
const canvas = $('#stone'), gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' });
let U = {}, model, count = 0, seed = 7, vbo, prog;

function setup() {
  prog = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  for (const n of ['uR', 'uP', 'uC', 'uF', 'uA', 'uB', 'uD', 'uSky', 'uSeed', 'uOpen']) U[n] = gl.getUniformLocation(prog, n);
  vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  [[3, 0], [3, 12], [4, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
  gl.enable(gl.DEPTH_TEST);
}
function load() {
  model = build(seed); count = model.data.length / 10;
  gl.bufferData(gl.ARRAY_BUFFER, model.data, gl.STATIC_DRAW);
  const c = new Float32Array(CELLS * 3); model.cells.forEach((k, i) => c.set(k.c, i * 3));
  gl.uniform3fv(U.uC, c); gl.uniform1f(U.uSeed, seed % 97);
}

/* ---------- Сцены: x и y в долях половины экрана ---------- */
const S = (x, y, s, ex, ring, ry, rx = .15) => ({ x, y, s, ex, ring, ry, rx });
const wide = {
  hero: [S(.12, .2, 1.32, 0, 0, 0)], split: [S(.5, 0, 1.25, .04, 0, .9), S(.52, 0, .98, .7, 0, 2.3, .3)],
  layers: [S(0, 0, 1.15, 1, 1, 3), S(0, 0, 1.15, 1, 1, 4.2)], play: [S(0, -.01, .92, 0, 0, 5.4)],
  macro: [S(-.78, 0, 2.15, .3, 0, 6.6, .25)], end: [S(.12, .2, 1.32, 0, 0, 8)],
};
const tall = {
  hero: [S(.06, .36, .84, 0, 0, 0)], split: [S(0, .28, .8, .04, 0, .9), S(0, .3, .62, .65, 0, 2.3, .3)],
  layers: [S(0, 0, .5, 1, 1, 3), S(0, 0, .5, 1, 1, 4.2)], play: [S(0, .14, .66, 0, 0, 5.4)],
  macro: [S(-.2, .62, 1.25, .3, 0, 6.6, .25)], end: [S(.06, .3, .84, 0, 0, 8)],
};
const scenes = $$('[data-scene]');
let keys = [], W = 1, H = 1, aspect = 1, portrait = false;
function layout() {
  W = innerWidth; H = canvas.clientHeight || innerHeight; aspect = W / H; portrait = aspect < .8 || W <= 720;
  const vh = innerHeight, set = portrait ? tall : wide;
  keys = scenes.flatMap(el => {
    const y = el.getBoundingClientRect().top + scrollY, st = set[el.dataset.scene];
    return st.length > 1 ? [[y, st[0]], [y + el.offsetHeight - vh, st[1]]] : [[y + Math.max(0, el.offsetHeight - vh) / 2, st[0]]];
  });
  const d = Math.min(devicePixelRatio || 1, portrait ? 2 : 1.75);
  canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  gl?.viewport(0, 0, canvas.width, canvas.height);
  onScroll();
}
function sample(y) {
  let i = 0; while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
  const [y0, a] = keys[i], [y1, b] = keys[i + 1], t = smooth(clamp((y - y0) / Math.max(1, y1 - y0))), o = {};
  for (const k in a) o[k] = mix(a[k], b[k], t);
  return o;
}

/* ---------- Текст и фон по скроллу ---------- */
const read = $('.read'), words = read.textContent.split(' ');
read.setAttribute('aria-label', read.textContent); read.setAttribute('role', 'text');
read.innerHTML = words.map(w => `<span aria-hidden="true">${w}</span>`).join(' ');
const spans = $$('span', read), split = $('.split'), layers = $('.layers');
const through = el => clamp(-el.getBoundingClientRect().top / (el.offsetHeight - innerHeight));
function onScroll() {
  const mid = innerHeight * .5;
  const now = scenes.find(el => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
  if (now) body.dataset.tone = now.dataset.tone;
  split.style.setProperty('--p', through(split).toFixed(3));
  const n = calm.matches ? 1e9 : through(layers) * 1.25 * spans.length + 2;
  spans.forEach((s, i) => { s.style.opacity = i < n ? 1 : .18; });
}
addEventListener('scroll', onScroll, { passive: true });

/* ---------- Управление ---------- */
let opened = false, pop = 1, popTo = 1;
const hit = $('.hit');
function crack(v) { opened = v; hit.setAttribute('aria-pressed', v); }
hit.addEventListener('click', () => crack(!opened));
$$('[data-set]').forEach(b => b.addEventListener('click', () => {
  mineral = b.dataset.set; root.dataset.mineral = mineral;
  $$('[data-set]').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('[data-name]').textContent = MIN[mineral].name;
  $('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--pale').trim();
  crack(true);
}));
$('#fresh').addEventListener('click', () => { if (gl) popTo = 0; });
const mouse = { x: 9, y: 9, tx: 0, ty: 0 };
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.x = e.clientX / W * 2 - 1; mouse.y = 1 - e.clientY / H * 2; });
root.addEventListener('pointerleave', () => { mouse.x = mouse.y = 9; });

/* ---------- Кадр ---------- */
const rotXY = (rx, ry) => { const a = Math.cos(ry), b = Math.sin(ry), c = Math.cos(rx), d = Math.sin(rx); return [a, d * b, -c * b, 0, c, d, b, -d * a, c * a]; };
const rotAx = ([x, y, z], t) => { const c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k]; };
const mul = (a, b) => { const o = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) o.push(a[i] * b[j * 3] + a[i + 3] * b[j * 3 + 1] + a[i + 6] * b[j * 3 + 2]); return o; };
const app = (m, v) => [0, 1, 2].map(i => m[i] * v[0] + m[i + 3] * v[1] + m[i + 6] * v[2]);
const Rs = new Float32Array(CELLS * 9), Ps = new Float32Array(CELLS * 4);
const HH = 2; let sy = 0, last = 0, clock = 0;
function frame(ms) {
  const dt = Math.min(.033, (ms - last) / 1000 || .016); last = ms;
  const still = calm.matches; if (!still) clock += dt;
  const ease = k => still ? 1 : 1 - Math.exp(-dt * k);
  sy += (scrollY - sy) * ease(9);
  const st = sample(sy), hw = HH * aspect;
  const nearPlay = clamp(1 - Math.abs(sy - $play()) / (innerHeight * .8));
  st.ex += opened ? .55 * nearPlay : 0;
  mouse.tx += ((Math.abs(mouse.x) > 1 || still ? 0 : mouse.x) - mouse.tx) * ease(4);
  mouse.ty += ((Math.abs(mouse.y) > 1 || still ? 0 : mouse.y) - mouse.ty) * ease(4);
  pop += (popTo - pop) * ease(11);
  if (popTo === 0 && pop < .03) { seed = 1 + Math.floor(Math.random() * 1e6); load(); model.cells.forEach(c => { c.ex = still ? 0 : 1.4; }); popTo = 1; crack(true); }
  const m = MIN[mineral]; for (const k of ['a', 'b', 'd', 'sky']) colors[k] = colors[k].map((v, i) => v + (m[k][i] - v) * ease(5));

  const R = rotXY(st.rx - mouse.ty * .18, st.ry + clock * .1 + mouse.tx * .3);
  const T = [st.x * hw, st.y * HH, 0], s = st.s * pop; let open = 0;
  model.cells.forEach((c, i) => {
    const dir = app(R, c.c), at = add(T, dir, s * (1 + c.ex)), z = 7 / (7 - at[2]);
    const dx = at[0] * z / hw - mouse.x, dy = at[1] * z / HH - mouse.y;
    const near = still ? 0 : Math.exp(-(dx * dx * aspect * aspect + dy * dy) * 9) * (dir[2] > -.2 ? 1 : .2);
    const tx = st.ex * (.75 + .5 * c.spin * .7) + near * .3;
    if (still) { c.ex = tx; c.ring = st.ring; }
    else for (const [p, v, t] of [['ex', 'vx', tx], ['ring', 'vr', st.ring]]) { c[v] += ((t - c[p]) * 46 * c.lag - c[v] * 9.5) * dt; c[p] += c[v] * dt; }
    if (Math.abs(c.ex) < 1e-4) c.ex = 0;
    const ang = (i + .5) / model.cells.length * Math.PI * 2 + st.ry * .35 + clock * .03, q = clamp(c.ring, 0, 1.2), out = 1 + (i % 3) * .1;
    const ring = [Math.cos(ang) * hw * (portrait ? 1.06 : .86) * out, Math.sin(ang) * HH * .84 * out, -.4 + (i % 4) * .25];
    const base = add(T, dir, s * (1 + Math.max(-.02, c.ex)));
    const spin = c.ex * c.spin * .7 + c.ring * (clock * .25 * c.spin + st.ry * .5);
    Rs.set(mul(R, rotAx(c.axis, spin)), i * 9);
    Ps.set([mix(base[0], ring[0], q), mix(base[1], ring[1], q), mix(base[2], ring[2], q), s], i * 4);
    open += clamp(Math.max(c.ex * 5, c.ring)) / model.cells.length;
  });
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(U.uR, false, Rs); gl.uniform4fv(U.uP, Ps);
  gl.uniform2f(U.uF, 7 / hw, 7 / HH); gl.uniform1f(U.uOpen, open);
  gl.uniform3fv(U.uA, colors.a); gl.uniform3fv(U.uB, colors.b); gl.uniform3fv(U.uD, colors.d); gl.uniform3fv(U.uSky, colors.sky);
  gl.drawArrays(gl.TRIANGLES, 0, count);
  requestAnimationFrame(frame);
}
const playAt = scenes.findIndex(e => e.dataset.scene === 'play') + 2; // до play две длинные сцены
const $play = () => keys[playAt][0];

layout();
addEventListener('resize', layout);
document.fonts?.ready.then(layout);
if (gl) {
  setup(); load(); sy = scrollY;
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); load(); layout(); });
  requestAnimationFrame(frame);
} else canvas.remove();
