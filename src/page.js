import { ART } from './art.js';
import { PROJECTS } from './projects.js';

const escape = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const image = ({ src, w, h }, cls = '') => `<img${cls && ` class="${cls}"`} src="${escape(src)}" width="${w}" height="${h}" alt="" loading="lazy" decoding="async">`;
const cover = (p, cls = '') => image({ src: p.cover, w: 1280, h: 800 }, cls).replace(' loading="lazy"', '');

// Every button carries a blue stone, the one from the letter o in the logo
const stone = d => `<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></i>`;
const AHEAD = 'M5 12h14M13 6l6 6-6 6', AWAY = 'M7 17 17 7M8.500 7H17v8.500', BACK = 'M19 12H5M11 6l-6 6 6 6';
const note = s => `<figcaption>${s.art ? ART[s.art] : ''}<div class="say">${s.title ? `<h3>${escape(s.title)}</h3>` : ''}<p>${escape(s.text)}</p></div></figcaption>`;

const renderCard = p => `<li><a class="card" href="#${escape(p.id)}" aria-haspopup="dialog"><span class="shot">${cover(p)}</span><span class="kind"><span class="sr">${escape(p.name)}, </span>${escape(p.kind)}</span></a></li>`;
const renderShot = s => s.phones
  ? `<figure class="show phones">${note(s)}<div>${s.phones.map(p => image(p)).join('')}</div></figure>`
  : `<figure class="show wide${s.grid ? ' grid' : ''}">${note(s)}<div>${(s.grid ?? [s]).map(i => image(i)).join('')}</div></figure>`;
const renderCase = p => `<dialog class="case" id="${escape(p.id)}" data-motion="${escape(p.motion)}" aria-labelledby="${escape(p.id)}-title" style="${Object.entries(p.colors).map(([k, v]) => `--${k}:${escape(v)}`).join(';')}">
    <button type="button" class="button back">${stone(BACK)}<span>All work</span></button>
    <div class="head">${cover(p, 'face')}</div>
    <div class="intro">
      <h2 id="${escape(p.id)}-title" tabindex="-1">${escape(p.title)}</h2>
      <div><p class="lead">${escape(p.text)}</p>${p.url ? `<a class="button" href="${escape(p.url)}" target="_blank" rel="noopener"><span>${escape(p.open ?? 'Open project')}</span>${stone(AWAY)}</a>` : ''}</div>
    </div>
    ${p.shots.map(renderShot).join('\n    ')}${p.note ? `\n    <p class="aside">${escape(p.note)}</p>` : ''}
    <p class="end"><a class="button" href="#contact"><span>Contact us</span>${stone(AHEAD)}</a></p>
  </dialog>`;

export function renderPage(template, { contact, projects = PROJECTS }) {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [{
      '@type': 'ProfessionalService', '@id': 'https://crubstone.com/#org', name: 'Crubstone', url: 'https://crubstone.com/',
      logo: 'https://crubstone.com/img/icon-512.png', image: 'https://crubstone.com/img/og.jpg',
      description: 'Crubstone is a small team that turns any idea into a working product: a website, a bot, an app or something new.',
      email: contact.email || undefined, areaServed: 'UA',
      founder: contact.founders.length ? contact.founders.map(name => ({ '@type': 'Person', name })) : undefined,
      sameAs: contact.github ? [contact.github] : undefined,
    }, {
      '@type': 'WebSite', '@id': 'https://crubstone.com/#site', url: 'https://crubstone.com/', name: 'Crubstone',
      inLanguage: 'en', publisher: { '@id': 'https://crubstone.com/#org' },
    }, {
      '@type': 'WebApplication', '@id': 'https://crubstone.com/#scribo', name: 'Scribo', url: 'https://scribo.pp.ua/',
      description: 'A blogging platform with posts, comments, real-time messages and an admin panel.', applicationCategory: 'SocialNetworkingApplication',
      creator: { '@id': 'https://crubstone.com/#org' }, publisher: { '@id': 'https://crubstone.com/#org' },
    }],
  };
  const values = {
    EMAIL: contact.email, TELEGRAM: contact.telegram, GITHUB: contact.github,
  };
  return template
    .replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, inner) => values[k] ? inner : '')
    .replace('{{MANY}}', projects.length > 1 ? ' many' : '')
    .replace('{{CARDS}}', () => projects.map(renderCard).join('\n          '))
    .replace('{{CASES}}', () => projects.map(renderCase).join('\n\n  '))
    .replace(/\{\{SCHEMA\}\}/g, () => JSON.stringify(schema).replace(/</g, '\\u003c'))
    .replace(/\{\{(\w+)\}\}/g, (_, k) => escape(values[k] ?? ''));
}
