// The contact form, on the main page and on /contact. The stone on the main page watches ask: how much is filled in, and a flash once the message is sent.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const ask = { fill: 0, flash: 0, wake() {} };

const form = $('.ask'), note = $('#note'), send = $('button', form);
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
    if (res.ok && out.ok) { form.reset(); fields.forEach(f => { f.style.height = ''; }); ask.fill = 0; ask.flash = 1; ask.wake(); say('Thank you. We got your message and will reply soon.'); }
    else if (out.errors) {
      const bad = fields.filter(f => out.errors[f.name]); bad.forEach(f => f.setAttribute('aria-invalid', 'true')); bad[0]?.focus();
      say(Object.values(out.errors).join(' '), true);
    } else say(res.status === 429 ? 'Too many messages in a row. Please try again in 10 minutes.' : FAIL, true);
  } catch { say(FAIL, true); }
  send.disabled = false;
});
