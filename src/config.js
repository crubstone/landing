import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); } catch (e) { if (e.code !== 'ENOENT') throw e; }

const list = v => (v ?? '').split(',').map(s => s.trim()).filter(Boolean);

export function readConfig(env = process.env) {
  const text = k => (env[k] ?? '').trim();
  return {
    port: Number(text('PORT')) || 4173,
    trustProxy: Number(text('TRUST_PROXY')) || (env.VERCEL ? 1 : 0),
    contact: {
      email: text('CONTACT_EMAIL'), phones: list(env.CONTACT_PHONES),
      telegram: text('CONTACT_TELEGRAM').replace(/^@/, ''), github: text('CONTACT_GITHUB'), founders: list(env.FOUNDERS),
    },
    mail: { key: text('RESEND_API_KEY'), from: text('MAIL_FROM'), to: list(env.MAIL_TO) },
    telegram: { token: text('TELEGRAM_BOT_TOKEN'), chats: list(env.TELEGRAM_CHAT_IDS) },
  };
}
