const escape = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function renderPage(template, { contact }) {
  const phone = contact.phones[0] ?? '';
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [{
      '@type': 'ProfessionalService', '@id': 'https://www.crubstone.com/#org', name: 'Crubstone', url: 'https://www.crubstone.com/',
      logo: 'https://www.crubstone.com/img/icon-512.png', image: 'https://www.crubstone.com/img/og.jpg',
      description: 'Crubstone is a small team that turns any idea into a working product: a website, a bot, an app or something new.',
      email: contact.email || undefined, telephone: contact.phones.length ? contact.phones : undefined, areaServed: 'UA',
      founder: contact.founders.length ? contact.founders.map(name => ({ '@type': 'Person', name })) : undefined,
      sameAs: contact.github ? [contact.github] : undefined,
    }, {
      '@type': 'WebSite', '@id': 'https://www.crubstone.com/#site', url: 'https://www.crubstone.com/', name: 'Crubstone',
      inLanguage: 'en', publisher: { '@id': 'https://www.crubstone.com/#org' },
    }],
  };
  const values = {
    EMAIL: contact.email, PHONE: phone, PHONE_LINK: phone.replace(/[^+\d]/g, ''), TELEGRAM: contact.telegram, GITHUB: contact.github,
  };
  return template
    .replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, inner) => values[k] ? inner : '')
    .replace(/\{\{SCHEMA\}\}/g, () => JSON.stringify(schema).replace(/</g, '\\u003c'))
    .replace(/\{\{(\w+)\}\}/g, (_, k) => escape(values[k] ?? ''));
}
