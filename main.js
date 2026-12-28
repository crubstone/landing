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
// Рельеф зависит только от точки пространства, поэтому соседние осколки сходятся без щелей.
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k);
  const row = (b, c) => mix(h3(i, b, c), h3(i + 1, b, c), u);
  return mix(mix(row(j, k), row(j + 1, k), v), mix(row(j, k + 1), row(j + 1, k + 1), v), w) - .5;
}
const relief = p => noise(p[0] * 2.4 + 7, p[1] * 2.4, p[2] * 2.4) * .17 + noise(p[0] * 6.5, p[1] * 6.5 + 3, p[2] * 6.5) * .05;
function shape(p, n) {
  const e = .02, b = relief(p), g = [0, 1, 2].map(i => { const q = [...p]; q[i] += e; return (relief(q) - b) / e; }), k = dot(g, n);
  return [add(p, norm(p), b), norm(n.map((v, i) => v - (g[i] - n[i] * k)))];
}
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
    cells.push({ c, axis: norm([r() - .5, r() - .5, r() - .5]), spin: .5 + r(), lag: .6 + r() * .8, ex: calm.matches ? 0 : .9 + r(), vx: 0, ring: 0, vr: 0 });
    for (const face of f) {
      const m = mean(face.v);
      face.v.forEach((a, k) => {
        const b = face.v[(k + 1) % face.v.length], e = sub(b, a);
        if (len(e) < 1e-5) return;
        const h = len(cross(e, sub(m, a))) / len(e);
        const rind = f.some(o => o !== face && o.outer && Math.abs(dot(o.n, a) - o.d) < 1e-4 && Math.abs(dot(o.n, b) - o.d) < 1e-4) ? 1 : 0;
        const tri = (A, B, C) => {
          const l = [len(sub(A.p, B.p)), len(sub(B.p, C.p)), len(sub(C.p, A.p))], big = Math.max(...l);
          if (big > .13) {
            if (l[1] === big) return tri(B, C, A);
            if (l[2] === big) return tri(C, A, B);
            const M = { p: add(A.p, sub(B.p, A.p), .5), w: (A.w + B.w) / 2 };
            tri(A, M, C); tri(M, B, C); return;
          }
          for (const { p, w } of [A, B, C]) { const [q, n] = shape(p, face.n); data.push(...q, ...n, id, face.outer, w, rind, ...p); }
        };
        tri({ p: a, w: 0 }, { p: b, w: 0 }, { p: m, w: h });
      });
    }
  });
  return { data: new Float32Array(data), cells };
}

/* ---------- Шейдеры ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 k; layout(location=3) in vec3 q;
uniform mat3 uR[${CELLS}]; uniform vec4 uP[${CELLS}]; uniform vec3 uC[${CELLS}]; uniform vec2 uF;
out vec3 vP, vW, vN, vK; flat out mat3 vR;
void main(){ int i=int(k.x+.5); mat3 R=uR[i]; vec3 w=uP[i].xyz+R*(p-uC[i])*uP[i].w;
 vP=q; vW=w; vN=n; vK=k.yzw; vR=R;
 float z=7.-w.z; gl_Position=vec4(w.xy*uF,z*1.02-1.,z); }`;
const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vP, vW, vN, vK; flat in mat3 vR; out vec4 o;
uniform vec3 uA,uB,uD,uSky; uniform float uSeed,uOpen,uGem; uniform int uOct;
vec3 h3(ivec3 i){ uvec3 v=uvec3(i+4096)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
 return vec3(v>>8u)*(2./16777215.)-1.; }
// Градиентный шум: x — высота, yzw — наклон
vec4 gn(vec3 x){ ivec3 i=ivec3(floor(x)); vec3 w=fract(x), u=w*w*w*(w*(w*6.-15.)+10.), d=30.*w*w*(w*(w-2.)+1.);
 vec3 a=h3(i),b=h3(i+ivec3(1,0,0)),c=h3(i+ivec3(0,1,0)),e=h3(i+ivec3(1,1,0)),f=h3(i+ivec3(0,0,1)),g=h3(i+ivec3(1,0,1)),j=h3(i+ivec3(0,1,1)),k=h3(i+ivec3(1,1,1));
 float A=dot(a,w),B=dot(b,w-vec3(1,0,0)),C=dot(c,w-vec3(0,1,0)),E=dot(e,w-vec3(1,1,0)),F=dot(f,w-vec3(0,0,1)),G=dot(g,w-vec3(1,0,1)),J=dot(j,w-vec3(0,1,1)),K=dot(k,w-vec3(1,1,1));
 return vec4(A+u.x*(B-A)+u.y*(C-A)+u.z*(F-A)+u.x*u.y*(A-B-C+E)+u.y*u.z*(A-C-F+J)+u.z*u.x*(A-B-F+G)+(-A+B+C-E+F-G-J+K)*u.x*u.y*u.z,
  a+u.x*(b-a)+u.y*(c-a)+u.z*(f-a)+u.x*u.y*(a-b-c+e)+u.y*u.z*(a-c-f+j)+u.z*u.x*(a-b-f+g)+(-a+b+c-e+f-g-j+k)*u.x*u.y*u.z
  +d*(vec3(B-A,C-A,F-A)+u.yzx*vec3(A-B-C+E,A-C-F+J,A-B-F+G)+u.zxy*vec3(A-B-F+G,A-B-C+E,A-C-F+J)+u.yzx*u.zxy*(-A+B+C-E+F-G-J+K))); }
float h1(float x){ return fract(sin(x*91.7+uSeed*7.3)*4375.5); }
float box(vec3 d,vec3 c,float a,float b){ return smoothstep(a,b,dot(d,normalize(c))); }
vec3 env(vec3 d){ vec3 c=mix(uSky*.10,uSky*.7,smoothstep(-.6,.9,d.y));
 return c+vec3(2.6)*box(d,vec3(-.6,1.,.55),.86,.92)+vec3(1.3)*box(d,vec3(1.,.15,.35),.93,.965); }
vec3 bands(vec3 p){
 vec3 s=vec3(uSeed*.37), q=p+.20*vec3(gn(p*1.7+s).x,gn(p*1.7+9.+s).x,gn(p*1.7+21.+s).x)+.012*gn(p*9.).x;
 float d=9.; for(int i=0;i<6;i++){ float f=float(i); vec3 c=vec3(h1(f+1.),h1(f+11.),h1(f+23.))*1.9-.95;
  float e=length(q-c)*(1.+.5*h1(f+31.)); float k=max(.16-abs(d-e),0.)/.16; d=min(d,e)-k*k*.04; }
 float t=d*13., i=floor(t), f=fract(t), w=fwidth(t);
 float tone=mix(h1(i+50.),h1(i+51.),smoothstep(.72-w,1.,f));
 tone+=.13*sin(t*17.+h1(i)*6.)*(1.-smoothstep(.05,.22,w))+.06*sin(t*61.)*(1.-smoothstep(.01,.06,w));
 vec3 c=mix(uA,uB,smoothstep(.0,.5,tone)); return mix(c,uD,smoothstep(.64,1.05,tone)*.85); }
void main(){
 float px=length(fwidth(vP)), outer=vK.x, e=vK.y;
 vec3 nl=normalize(vN), v=normalize(vec3(0,0,7)-vW), col, L=normalize(vec3(-.55,.9,.75));
 vec3 bent=normalize(vP);
 float hh=0., f=2.2, a=.5; vec3 g=vec3(0), x=vP;
 for(int i=0;i<uOct;i++){ float k=a*clamp(1.6-f*px*2.2,0.,1.); vec4 m=gn(x*f+float(i)*5.3); hh+=k*m.x; g+=k*f*m.yzw; f*=2.13; a*=.47; }
 vec4 fleck=gn(vP*52.+hh*2.), mica=gn(vP*88.+9.);
 float rag=.018+hh*.05;
 float gem=smoothstep(-.05,.05,uGem*1.5-.75+hh*.9);
 float rock=max(outer*(1.-gem), vK.z*(1.-outer)*(1.-smoothstep(-px,px,e-rag)));
 float seam=outer*(1.-vK.z)*(1.-smoothstep(.0,.012,e));
 {
  vec3 n=nl; float worn=outer*vK.z*(1.-smoothstep(.0,.06,e));
  n=normalize(mix(n,bent,worn*.5)); n=normalize(vR*normalize(n-.16*(g-dot(g,n)*n)));
  float fine=1.-smoothstep(.006,.02,px);
  vec3 c=mix(vec3(.050,.055,.064),vec3(.20,.21,.225),smoothstep(-.32,.38,hh));
  c=mix(c,vec3(.47,.49,.52),smoothstep(.18,.42,fleck.x)*.42*fine);
  c=mix(c,vec3(.016,.018,.022),smoothstep(.14,.34,-mica.x)*.6*fine);
  float vein=abs(gn(vP*1.55+3.+uSeed).x+hh*.10+.02); c=mix(c,uB*.8,(1.-smoothstep(.002,.013+px,vein))*.85*smoothstep(-.12,.12,gn(vP*2.3+17.).x+.05));
  c*=1.+worn*.7;
  float df=max(dot(n,L),0.), sd=max(dot(n,normalize(vec3(1.,.1,.35))),0.), ao=mix(.55,1.,smoothstep(-.35,.2,hh));
  float gl=pow(max(dot(n,normalize(L+v)),0.),38.)*(.10+.9*smoothstep(.24,.36,mica.x)*fine);
  float rim=pow(1.-max(dot(n,v),0.),3.);
  col=(c*(df*2.5+sd*.55+uSky*(.42+.34*n.y))+vec3(gl*.55)*df+uSky*rim*.10)*ao;
  col*=mix(1.,.35,(1.-outer)*(1.-uOpen));
 }
 if(rock<.999){
  vec3 n=normalize(vR*normalize(mix(nl,bent,outer*.55)+.010*gn(vP*11.).yzw));
  vec3 c=bands(vP*mix(1.,.5,outer)), r=reflect(-v,n);
  float fr=.045+.6*pow(1.-max(dot(n,v),0.),5.);
  vec3 p=c*(.48+1.05*max(dot(n,L),0.)+.35*max(dot(n,v),0.))+env(r)*fr;
  p*=mix(mix(.12,1.,uOpen),1.,outer);
  col=mix(p,col,rock);
 }
 col*=1.-seam*mix(.55,.15,uOpen)*(1.-gem*.8);
 col=col/(1.+col*.18);
 o=vec4(pow(max(col,0.),vec3(1./2.2)),1.);
}`;

/* ---------- Рендер ---------- */
const MIN = {
  agate: { name: 'агат', a: [.006, .038, .25], b: [.011, .17, .96], d: [.62, .81, 1.0], sky: [.84, .90, 1.0] },
  malachite: { name: 'малахит', a: [.002, .055, .034], b: [.006, .27, .155], d: [.36, .83, .55], sky: [.72, .92, .82] },
  carnelian: { name: 'сердолик', a: [.11, .010, .003], b: [.60, .072, .014], d: [1.0, .50, .26], sky: [1.0, .85, .76] },
  rhodonite: { name: 'родонит', a: [.09, .006, .022], b: [.55, .040, .135], d: [1.0, .50, .62], sky: [1.0, .82, .87] },
};
let mineral = 'agate', colors = structuredClone(MIN.agate);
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
  for (const n of ['uR', 'uP', 'uC', 'uF', 'uA', 'uB', 'uD', 'uSky', 'uSeed', 'uOpen', 'uGem', 'uOct']) U[n] = gl.getUniformLocation(prog, n);
  vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  [[3, 0], [3, 12], [4, 24], [3, 40]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o); });
  gl.enable(gl.DEPTH_TEST);
}
function load() {
  model = build(seed); count = model.data.length / 13;
  gl.bufferData(gl.ARRAY_BUFFER, model.data, gl.STATIC_DRAW);
  const c = new Float32Array(CELLS * 3); model.cells.forEach((k, i) => c.set(k.c, i * 3));
  gl.uniform3fv(U.uC, c); gl.uniform1f(U.uSeed, seed % 97);
}

/* ---------- Сцены: x и y в долях половины экрана ---------- */
const S = (x, y, s, ex, ring, ry, rx = .15, gem = 0, rz = 0) => ({ x, y, s, ex, ring, ry, rx, gem, rz });
const wide = {
  split: [S(.5, 0, 1.08, .03, 0, 2.4), S(.52, 0, .86, .7, 0, 3.6, .3)],
  layers: [S(0, 0, .86, 1, 1, 4.4), S(0, 0, .86, 1, 1, 5.4)], play: [S(0, .02, .84, 0, 0, 6.6)],
  project: [S(-.6, 0, 1.26, .22, 0, 7.6, .25), S(-.6, 0, 1.26, .34, 0, 8.4, .25)],
};
const tall = {
  hero: [S(0, .36, .72, 0, 0, 0, .1, 1)], split: [S(0, .26, .7, .03, 0, 1.4), S(0, .28, .52, .65, 0, 2.6, .3)],
  layers: [S(0, 0, .42, 1, 1, 3.4), S(0, 0, .42, 1, 1, 4.4)], play: [S(0, .16, .56, 0, 0, 5.4)],
  project: [S(0, .3, .74, .22, 0, 6.6, .25), S(0, .3, .74, .34, 0, 7.4, .25)], end: [S(0, .34, .72, 0, 0, 8.4, .1, 1)],
};
const scenes = $$('[data-scene]');
let keys = [], W = 1, H = 1, aspect = 1, portrait = false;
function layout() {
  W = innerWidth; H = canvas.clientHeight || innerHeight; aspect = W / H; portrait = aspect < .8 || W <= 720;
  const vh = innerHeight, max = root.scrollHeight - vh, fit = portrait ? 1 : Math.min(1, aspect / 1.5);
  root.classList.toggle('gl-slot', !!gl && !portrait);
  // На широком экране камень занимает место буквы «o» в логотипе
  const slot = (el, at, ry) => { const b = $('.slot', el).getBoundingClientRect(), cy = b.top + scrollY + b.height / 2 - at; return S((b.left + b.width / 2) / W * 2 - 1, 1 - cy / H * 2, b.height / H * 2 / 1.17, 0, 0, ry, .1, 1, Math.PI / 2); };
  keys = scenes.flatMap(el => {
    const y = el.getBoundingClientRect().top + scrollY, name = el.dataset.scene;
    if (!portrait && name === 'hero') return [[y, slot(el, y, 0)], [y + vh * .25, slot(el, y + vh * .25, .3)]];
    if (!portrait && name === 'end') return [[max, slot(el, max, 9.6)]];
    const st = (portrait ? tall : wide)[name].map(k => ({ ...k, s: k.s * fit }));
    if (name === 'end') return [[max, st[0]]];
    return st.length > 1 ? [[y, st[0]], [y + el.offsetHeight - vh, st[1]]] : [[y + Math.max(0, el.offsetHeight - vh) / 2, st[0]]];
  });
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  gl?.viewport(0, 0, canvas.width, canvas.height);
  onScroll();
}
const gap = i => keys[i][1].ring !== keys[i + 1][1].ring || keys[i + 1][0] - keys[i][0] <= innerHeight * 1.05 ? .14 : 0;
function sample(y) {
  let i = 0; while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
  const [y0, a] = keys[i], [y1, b] = keys[i + 1], t = smooth(clamp(((y - y0) / Math.max(1, y1 - y0) - gap(i)) / (1 - 2 * gap(i)))), o = {};
  for (const k in a) o[k] = mix(a[k], b[k], t);
  return o;
}

/* ---------- Текст и фон по скроллу ---------- */
const read = $('.read'), words = read.textContent.split(' ');
read.setAttribute('aria-label', read.textContent); read.setAttribute('role', 'text');
read.innerHTML = words.map(w => `<span aria-hidden="true">${w}</span>`).join(' ');
const fades = $$('[data-fade]').map(el => [el, el.closest('[data-scene]')]), heroWord = $('.hero .word'), heroCopy = $('.hero-copy'), endWord = $('.end .word');
const spans = $$('span', read), split = $('.split'), layers = $('.layers');
const through = el => clamp(-el.getBoundingClientRect().top / (el.offsetHeight - innerHeight));
function onScroll() {
  const mid = innerHeight * .5;
  const now = scenes.find(el => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
  if (now) body.dataset.tone = now.dataset.tone;
  // Текст уходит раньше, чем камень начинает двигаться через его место
  const vh = innerHeight;
  for (const [el, box] of fades) { const b = box.getBoundingClientRect(); box.shown = Math.min(clamp((vh * .42 - b.top) / (vh * .3)), clamp((b.bottom - vh * .62) / (vh * .3))); if (!gl) el.style.opacity = box.shown; }
  heroWord.style.opacity = clamp(1.7 - scrollY / vh * 3.4).toFixed(3); heroCopy.style.opacity = clamp(1.4 - scrollY / vh * 4).toFixed(3);
  const left = root.scrollHeight - vh - scrollY; endWord.style.opacity = clamp(1 - left / (vh * .12)).toFixed(3);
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
  st.ex += opened ? .5 * nearPlay : 0;
  mouse.tx += ((Math.abs(mouse.x) > 1 || still ? 0 : mouse.x) - mouse.tx) * ease(4);
  mouse.ty += ((Math.abs(mouse.y) > 1 || still ? 0 : mouse.y) - mouse.ty) * ease(4);
  pop += (popTo - pop) * ease(11);
  if (popTo === 0 && pop < .03) { seed = 1 + Math.floor(Math.random() * 1e6); load(); model.cells.forEach(c => { c.ex = still ? 0 : 1.4; }); popTo = 1; crack(true); }
  const m = MIN[mineral]; for (const k of ['a', 'b', 'd', 'sky']) colors[k] = colors[k].map((v, i) => v + (m[k][i] - v) * ease(5));

  const R = mul(rotXY(st.rx - mouse.ty * .18, st.ry + clock * .1 + mouse.tx * .3), rotAx([0, 0, 1], st.rz));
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
    // На телефоне осколки держатся сверху и снизу, на широком экране — кольцом вокруг текста
    const half = model.cells.length / 2, col = Math.floor(i / 2), top = i % 2 ? -1 : 1;
    const ring = portrait ? [((col + .5) / half * 2 - 1) * hw * 1.05 + Math.sin(clock * .2 + i) * .04, top * HH * (.66 + (col % 3) * .15), -.3]
      : [Math.cos(ang) * hw * .92 * out, Math.sin(ang) * HH * .88 * out, -.5 + (i % 4) * .2];
    const base = add(T, dir, s * (1 + Math.max(-.02, c.ex)));
    const spin = c.ex * c.spin * .7 + c.ring * (clock * .25 * c.spin + st.ry * .5);
    Rs.set(mul(R, rotAx(c.axis, spin)), i * 9);
    Ps.set([mix(base[0], ring[0], q), mix(base[1], ring[1], q), mix(base[2], ring[2], q), s], i * 4);
    open += clamp(Math.max(c.ex * 5, c.ring)) / model.cells.length;
  });
  // Пока осколки летят, текст ждёт: они не могут его перекрыть
  const rings = model.cells.map(c => c.ring), away = smooth(clamp((Math.min(...rings) - .6) / .3)), home = smooth(clamp((.3 - Math.max(...rings)) / .25));
  for (const [el, box] of fades) el.style.opacity = (box.shown * (box === layers ? away : home)).toFixed(3);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(U.uR, false, Rs); gl.uniform4fv(U.uP, Ps);
  gl.uniform2f(U.uF, 7 / hw, 7 / HH); gl.uniform1f(U.uOpen, open); gl.uniform1f(U.uGem, st.gem); gl.uniform1i(U.uOct, portrait ? 6 : 8);
  gl.uniform3fv(U.uA, colors.a); gl.uniform3fv(U.uB, colors.b); gl.uniform3fv(U.uD, colors.d); gl.uniform3fv(U.uSky, colors.sky);
  gl.drawArrays(gl.TRIANGLES, 0, count);
  requestAnimationFrame(frame);
}
const playEl = $('.play'), $play = () => playEl.offsetTop;

layout();
addEventListener('resize', layout);
document.fonts?.ready.then(layout);
if (gl) {
  setup(); load(); sy = scrollY;
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); load(); layout(); });
  requestAnimationFrame(frame);
} else canvas.remove();
