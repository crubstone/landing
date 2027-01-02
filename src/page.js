import { readFileSync } from 'node:fs';
import { ART } from './art.js';
import { PROJECTS } from './projects.js';

const escape = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const image = ({ src, w, h }, cls = '') => `<img${cls && ` class="${cls}"`} src="${escape(src)}" width="${w}" height="${h}" alt="" loading="lazy" decoding="async">`;
const cover = (p, cls = '') => image({ src: p.cover, w: 1280, h: 800 }, cls).replace(' loading="lazy"', '');

// Every button carries a blue stone, the one from the letter o in the logo
const stone = d => `<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></i>`;
const AHEAD = 'M5 12h14M13 6l6 6-6 6', AWAY = 'M7 17 17 7M8.500 7H17v8.500', BACK = 'M19 12H5M11 6l-6 6 6 6';
const note = s => `<figcaption>${s.art ? ART[s.art] : ''}<div class="say">${s.title ? `<h3>${escape(s.title)}</h3>` : ''}<p>${escape(s.text)}</p></div></figcaption>`;

const SITE = 'https://crubstone.com';
// Every path is written out in full: this is how Vercel finds the files it has to upload
const PARTS = {
  LOGO: readFileSync(new URL('../views/logo.svg', import.meta.url), 'utf8').trim(),
  FORM: readFileSync(new URL('../views/form.html', import.meta.url), 'utf8').trim(),
  FOOT: readFileSync(new URL('../views/foot.html', import.meta.url), 'utf8').trim(),
};

// On the main page a card opens the project in place, see data-to in main.js. Everywhere else it is a plain link.
const renderCard = (p, home) => `<li><a class="card" href="/work/${escape(p.id)}"${home ? ` data-to="#${escape(p.id)}" aria-haspopup="dialog"` : ''}><span class="shot">${cover(p)}</span><span class="kind"><span class="sr">${escape(p.name)}, </span>${escape(p.kind)}</span></a></li>`;
const renderShot = s => s.phones
  ? `<figure class="show phones">${note(s)}<div>${s.phones.map(p => image(p)).join('')}</div></figure>`
  : `<figure class="show wide${s.grid ? ' grid' : ''}">${note(s)}<div>${(s.grid ?? [s]).map(i => image(i)).join('')}</div></figure>`;
const look = p => `data-motion="${escape(p.motion)}" aria-labelledby="${escape(p.id)}-title" style="${Object.entries(p.colors).map(([k, v]) => `--${k}:${escape(v)}`).join(';')}"`;
const renderBody = (p, h, contact) => `<div class="head">${cover(p, 'face')}</div>
    <div class="intro">
      <${h} id="${escape(p.id)}-title" tabindex="-1">${escape(p.title)}</${h}>
      <div><p class="lead">${escape(p.text)}</p>${p.url ? `<a class="button" href="${escape(p.url)}" target="_blank" rel="noopener"><span>${escape(p.open ?? 'Open project')}</span>${stone(AWAY)}</a>` : ''}</div>
    </div>
    ${p.shots.map(renderShot).join('\n    ')}
    <p class="end"><a class="button" href="${contact}"><span>Contact us</span>${stone(AHEAD)}</a></p>`;
const renderCase = p => `<dialog class="case" id="${escape(p.id)}" ${look(p)}>
    <button type="button" class="button back">${stone(BACK)}<span>All work</span></button>
    ${renderBody(p, 'h2', '#contact')}
  </dialog>`;

// Puts the shared parts and the contacts into a template
function fill(template, contact, over) {
  const values = { EMAIL: contact.email, TELEGRAM: contact.telegram, GITHUB: contact.github };
  return template
    .replace(/\{\{(LOGO|FORM|FOOT)\}\}/g, (_, k) => PARTS[k])
    .replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, inner) => values[k] ? inner : '')
    .replace(/\{\{(\w+)\}\}/g, (_, k) => k in over ? over[k] : escape(values[k] ?? ''));
}
const json = x => JSON.stringify(x).replace(/</g, '\\u003c');

export function renderPage(template, { contact, projects = PROJECTS }) {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [{
      '@type': 'WebSite', '@id': 'https://crubstone.com/#site', url: 'https://crubstone.com/', name: 'Crubstone',
      inLanguage: 'en', publisher: { '@id': 'https://crubstone.com/#org' },
    }, {
      '@type': 'ProfessionalService', '@id': 'https://crubstone.com/#org', name: 'Crubstone', url: 'https://crubstone.com/',
      logo: 'https://crubstone.com/img/icon-512.png', image: 'https://crubstone.com/img/og.jpg',
      description: 'Crubstone is a small team that turns any idea into a working product: a website, a bot, an app or something new.',
      email: contact.email || undefined, areaServed: 'UA',
      founder: contact.founders.length ? contact.founders.map(name => ({ '@type': 'Person', name })) : undefined,
      sameAs: contact.github ? [contact.github] : undefined,
    }, {
      '@type': 'WebApplication', '@id': 'https://crubstone.com/#scribo', name: 'Scribo', url: 'https://scribo.pp.ua/',
      description: 'A blogging platform with posts, comments, real-time messages and an admin panel.', applicationCategory: 'SocialNetworkingApplication',
      creator: { '@id': 'https://crubstone.com/#org' }, publisher: { '@id': 'https://crubstone.com/#org' },
    }],
  };
  return fill(template, contact, {
    MANY: projects.length > 1 ? ' many' : '',
    CARDS: projects.map(p => renderCard(p, true)).join('\n          '),
    CASES: projects.map(renderCase).join('\n\n  '),
    SCHEMA: json(schema),
  });
}

// Pages of their own for search engines and direct links. The words are those of the main page.
export function renderPages(template, { contact, projects = PROJECTS }) {
  const go = `<a class="button" href="/contact"><span>Share your idea with us</span>${stone(AHEAD)}</a>`;
  const pages = [
    {
      path: '/services', name: 'Services', title: 'Services: web, mobile, bots and AI | Crubstone',
      about: 'If you can imagine it, we can build it: web applications, mobile apps, Telegram bots, AI assistants, automation and integrations.',
      main: `<section class="sheet">
      <h1>If you can imagine it, we can build it</h1>
      <p class="lead">These are just examples. If your idea isn’t here, we’ll build it anyway.</p>
      <ul class="offers">
        <li>Web applications</li>
        <li>Mobile apps</li>
        <li>Telegram bots</li>
        <li>AI assistants</li>
        <li>Business automation</li>
        <li>Integrations</li>
        <li><a href="/contact">Your idea</a></li>
      </ul>
      <h2>We crack hard problems</h2>
      <p class="lead">Bring us a task. We take it apart, find what matters and build it. Then we support it after launch.</p>
      ${go}
    </section>`,
    },
    {
      path: '/work', name: 'Work', title: 'Our work | Crubstone',
      about: 'Ideas that Crubstone has turned into working products.',
      main: `<section class="sheet">
      <h1>Our work</h1>
      <ul class="works">
        ${projects.map(p => renderCard(p)).join('\n        ')}
      </ul>
      ${go}
    </section>`,
    },
    ...projects.map(p => ({
      path: `/work/${p.id}`, name: p.name, title: `${p.name}: ${p.kind.toLowerCase()} | Crubstone`, about: `${p.title}. ${p.text}`, light: true, image: p.shots.find(s => s.src)?.src,
      main: `<article class="case" ${look(p)}>
    ${renderBody(p, 'h1', '/contact')}
  </article>`,
    })),
    {
      path: '/contact', name: 'Contact', title: 'Contact: tell us your idea | Crubstone', light: true,
      about: 'Bring us any idea. We turn it into a working product and support it after launch.',
      main: `<section class="sheet ask-us">
      <h1>Tell us your idea</h1>
      ${PARTS.FORM}
    </section>`,
      script: '<script src="/form.js" type="module"></script>',
    },
  ];
  return new Map(pages.map(page => {
    const url = SITE + page.path, up = pages.filter(q => page.path === q.path || page.path.startsWith(`${q.path}/`));
    const trail = [{ name: 'Crubstone', item: `${SITE}/` }, ...up.map(q => ({ name: q.name, item: SITE + q.path }))];
    const schema = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map((q, i) => ({ '@type': 'ListItem', position: i + 1, ...q })) };
    const nav = ['services', 'work', 'contact'].map(s => `<a href="/${s}"${page.path.startsWith(`/${s}`) ? ' aria-current="page"' : ''}>${s[0].toUpperCase()}${s.slice(1)}</a>`).join('\n      ');
    return [page.path, fill(template, contact, {
      TITLE: escape(page.title), ABOUT: escape(page.about), URL: escape(url), IMAGE: escape(SITE + (page.image ?? '/img/og.jpg')),
      NIGHT: page.light ? '' : ' class="night"', TONE: page.light ? 'light' : 'dark', COLOR: page.light ? '#e9ecf1' : '#0b0d11',
      NAV: nav, MAIN: fill(page.main, contact, {}), SCRIPT: page.script ?? '', SCHEMA: json(schema),
    })];
  }));
}

export const renderMap = paths => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(p => `  <url><loc>${SITE}${escape(p)}</loc></url>`).join('\n')}
</urlset>
`;
