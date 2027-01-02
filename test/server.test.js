import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { readConfig } from '../src/config.js';
import { createNotifier } from '../src/notify.js';
import { createApp } from '../src/app.js';

const env = { CONTACT_EMAIL: 'a"b@x.io', RESEND_API_KEY: 'KEY', MAIL_FROM: 'site@x.io', MAIL_TO: 'one@x.io, two@x.io', TELEGRAM_BOT_TOKEN: 'SECRET', TELEGRAM_CHAT_IDS: '1,2' };
const good = { name: 'Ann\r\nBcc: z@z.io', email: 'ann@mail.io', about: 'Hi' };

async function run(over, deps, fn) {
  const config = readConfig({ ...env, ...over }), logs = [];
  const app = createApp(express(), config, createNotifier(config, deps), { error: m => logs.push(String(m)) });
  const server = app.listen(0); await new Promise(r => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = body => fetch(`${base}/api/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try { await fn({ base, post, logs }); } finally { server.close(); server.closeAllConnections(); }
}
const deps = (mails = [], chats = [], fail = {}) => ({
  fetch: async (url, o) => {
    const body = JSON.parse(o.body);
    if (url.startsWith('https://api.resend.com/')) {
      assert.equal(o.headers.authorization, 'Bearer KEY');
      if (fail.mail?.(body)) return { ok: false, status: 403, json: async () => ({ message: 'domain is not verified' }) };
      mails.push(body); return { ok: true };
    }
    if (fail.chat) throw new Error(`bad ${url}`);
    chats.push(body); return { ok: true };
  },
});

test('заявка уходит на все почты отдельными письмами и во все чаты', async () => {
  const mails = [], chats = [];
  await run({}, deps(mails, chats), async ({ post }) => {
    assert.equal((await post(good)).status, 200);
    assert.deepEqual(mails.map(m => m.to[0]), ['one@x.io', 'two@x.io']);
    assert.equal(mails[0].reply_to, 'ann@mail.io');
    assert.ok(!/[\r\n]/.test(mails[0].subject));
    assert.deepEqual(chats.map(c => c.chat_id), ['1', '2']);
  });
});
test('сбой одного канала не теряет заявку, токен не попадает в журнал', async () => {
  const mails = [];
  await run({}, deps(mails, [], { mail: m => m.to[0] === 'one@x.io', chat: true }), async ({ post, logs }) => {
    assert.equal((await post(good)).status, 200);
    assert.equal(mails.length, 1); assert.equal(logs.length, 3); assert.ok(!logs.join().includes('SECRET'));
  });
});
test('если не дошло никуда, форма узнаёт об этом', async () => {
  await run({}, deps([], [], { mail: () => true, chat: true }), async ({ post }) => assert.equal((await post(good)).status, 502));
  await run({ RESEND_API_KEY: '', TELEGRAM_BOT_TOKEN: '' }, {}, async ({ post }) => assert.equal((await post(good)).status, 503));
});
test('проверка полей, ловушка для ботов и ограничение частоты', async () => {
  const mails = [];
  await run({}, deps(mails), async ({ post }) => {
    const bad = await post({ email: '+380 99 000 00 00', about: ' ' }); assert.equal(bad.status, 422);
    assert.deepEqual(Object.keys((await bad.json()).errors), ['email', 'about']);
    assert.equal((await post({ ...good, website: 'spam' })).status, 200); assert.equal(mails.length, 0);
    for (let i = 0; i < 5; i++) assert.equal((await post(good)).status, 200);
    assert.equal((await post(good)).status, 429);
  });
});
test('страница получает контакты из настроек, секреты не раздаются', async () => {
  await run({}, deps(), async ({ base }) => {
    const html = await (await fetch(base)).text();
    assert.ok(!html.includes('tel:')); assert.ok(html.includes('a&#34;b@x.io')); assert.ok(!html.includes('{{'));
    for (const p of ['/.env', '/server.js', '/..%2f.env']) assert.ok((await fetch(base + p)).status >= 400, p);
    assert.equal((await fetch(`${base}/en/`, { redirect: 'manual' })).status, 301);
  });
});
test('все адреса сайта ведут на crubstone.com без www, Scribo указан как продукт Crubstone', async () => {
  await run({}, deps(), async ({ base }) => {
    const [page, map, robots] = await Promise.all(['/', '/sitemap.xml', '/robots.txt'].map(async p => (await fetch(base + p)).text()));
    for (const text of [page, map, robots]) assert.ok(!text.includes('www.crubstone.com'));
    assert.ok(page.includes('<link rel="canonical" href="https://crubstone.com/">'));
    assert.ok(map.includes('<loc>https://crubstone.com/</loc>'));
    const graph = JSON.parse(page.match(/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const org = graph.find(x => x['@type'] === 'ProfessionalService'), scribo = graph.find(x => x.name === 'Scribo');
    assert.equal(scribo.publisher['@id'], org['@id']);
  });
});
test('у каждой работы есть карточка и своя страница, на сайте только настоящие проекты', async () => {
  await run({}, deps(), async ({ base }) => {
    const html = await (await fetch(base)).text();
    const cards = [...html.matchAll(/class="card" href="\/work\/([\w-]+)"/g)].map(m => m[1]), pages = [...html.matchAll(/<dialog class="case" id="([\w-]+)"/g)].map(m => m[1]);
    assert.deepEqual(cards, ['scribo']); assert.deepEqual(pages, cards);
    assert.ok(!html.includes('mock')); assert.ok(!/see the code/i.test(html));
    for (const [, src] of html.matchAll(/<img[^>]* src="(\/[^"]+)"/g)) assert.equal((await fetch(base + src)).status, 200, src);
  });
});
test('у разделов и проектов есть свои страницы, все они в карте сайта', async () => {
  await run({}, deps(), async ({ base }) => {
    const map = await (await fetch(`${base}/sitemap.xml`)).text(), titles = new Set();
    const paths = [...map.matchAll(/<loc>https:\/\/crubstone\.com([^<]*)<\/loc>/g)].map(m => m[1]);
    assert.deepEqual(paths, ['/', '/services', '/work', '/work/scribo', '/contact']);
    for (const p of paths) {
      const res = await fetch(base + p), html = await res.text(); assert.equal(res.status, 200, p);
      assert.ok(html.includes(`<link rel="canonical" href="https://crubstone.com${p}">`), p); assert.ok(!html.includes('{{'), p);
      assert.equal(html.match(/<h1[ >]/g).length, 1, p); titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
      for (const [, json] of html.matchAll(/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(json);
      for (const [, to] of html.matchAll(/<a[^>]* href="(\/[^"]*)"/g)) assert.ok(paths.includes(to), `${p} -> ${to}`);
    }
    assert.equal(titles.size, paths.length);
  });
});
