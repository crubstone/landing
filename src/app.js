import express from 'express';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isEmail } from './notify.js';
import { renderMap, renderPage, renderPages } from './page.js';

const LIMITS = { name: 100, email: 254, about: 4000 };
const WINDOW = 10 * 60_000, PER_WINDOW = 5;

function limiter() {
  const seen = new Map();
  return ip => {
    const now = Date.now();
    if (seen.size > 5000) for (const [k, v] of seen) if (now - v.from > WINDOW) seen.delete(k);
    let hit = seen.get(ip);
    if (!hit || now - hit.from > WINDOW) seen.set(ip, hit = { from: now, count: 0 });
    return ++hit.count <= PER_WINDOW;
  };
}

export function parseRequest(body) {
  const line = k => typeof body?.[k] === 'string' ? body[k].replace(/[\r\n\t]+/g, ' ').trim() : '';
  const request = { name: line('name'), email: line('email'), about: typeof body?.about === 'string' ? body.about.trim() : '' };
  const errors = {};
  if (!isEmail(request.email)) errors.email = 'Enter a valid email address.';
  if (!request.about) errors.about = 'Tell us a little about your idea.';
  for (const k in LIMITS) if (request[k].length > LIMITS[k]) errors[k] = `Keep this under ${LIMITS[k]} characters.`;
  return { request, errors };
}

export function createApp(app, config, notifier, log = console) {
  const root = path.join(import.meta.dirname, '..'), allow = limiter();
  const page = renderPage(readFileSync(new URL('../views/index.html', import.meta.url), 'utf8'), config);
  const pages = renderPages(readFileSync(new URL('../views/page.html', import.meta.url), 'utf8'), config), map = renderMap(['/', ...pages.keys()]);
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY' }); next(); });

  app.get('/', (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(page));
  for (const [at, html] of pages) app.get(at, (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(html));
  app.get('/sitemap.xml', (req, res) => res.type('xml').send(map));
  app.get(['/en', '/index.html'], (req, res) => res.redirect(301, '/'));

  app.post('/api/contact', express.json({ limit: '32kb' }), async (req, res) => {
    if (req.body?.website) return res.json({ ok: true });
    const { request, errors } = parseRequest(req.body);
    if (Object.keys(errors).length) return res.status(422).json({ ok: false, errors });
    if (!allow(req.ip)) return res.status(429).json({ ok: false, error: 'limit' });
    if (!notifier.ready) { log.error('Заявка не отправлена: в .env не настроены ни почта, ни Telegram'); return res.status(503).json({ ok: false, error: 'unavailable' }); }
    const { delivered, failed } = await notifier.notify(request);
    for (const f of failed) log.error(`Не доставлено: ${f}`);
    res.status(delivered ? 200 : 502).json(delivered ? { ok: true } : { ok: false, error: 'unavailable' });
  });

  app.use(express.static(path.join(root, 'public'), { index: false, maxAge: 0 }));
  app.use((req, res) => res.status(404).type('text').send('Page not found'));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) log.error(err);
    res.status(status).json({ ok: false, error: status === 500 ? 'server' : 'request' });
  });
  return app;
}
