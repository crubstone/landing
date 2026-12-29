const EMAIL = /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/;
export const isEmail = v => EMAIL.test(v);

const asText = r => `Name: ${r.name || '—'}\nContact: ${r.contact}\n\n${r.about}`;

export function createNotifier({ mail, telegram }, { fetch: send = fetch } = {}) {
  const hasMail = Boolean(mail.key && mail.from && mail.to.length);
  const hasTelegram = Boolean(telegram.token && telegram.chats.length);

  const toMail = to => async request => {
    const res = await send('https://api.resend.com/emails', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${mail.key}` }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: `Crubstone website <${mail.from}>`, to: [to], subject: `New request: ${request.name || request.contact}`,
        text: asText(request), ...(isEmail(request.contact) && { reply_to: request.contact }),
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.json().catch(() => ({}))).message ?? ''}`);
  };
  const toChat = chat => async request => {
    const res = await send(`https://api.telegram.org/bot${telegram.token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ chat_id: chat, text: `New request\n\n${asText(request)}`, link_preview_options: { is_disabled: true } }),
    });
    if (!res.ok) throw new Error(`Telegram ${res.status}: ${(await res.json().catch(() => ({}))).description ?? ''}`);
  };

  const channels = [
    ...(hasMail ? mail.to.map((to, i) => ({ name: `mail #${i + 1}`, send: toMail(to) })) : []),
    ...(hasTelegram ? telegram.chats.map((chat, i) => ({ name: `telegram #${i + 1}`, send: toChat(chat) })) : []),
  ];
  return {
    ready: channels.length > 0, hasMail, hasTelegram,
    async notify(request) {
      const results = await Promise.allSettled(channels.map(c => c.send(request)));
      const failed = results.flatMap((r, i) => r.status === 'rejected'
        ? [`${channels[i].name}: ${String(r.reason?.message ?? r.reason).replaceAll(telegram.token || '\0', '***')}`] : []);
      return { delivered: channels.length - failed.length, failed };
    },
  };
}
