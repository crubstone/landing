import express from 'express';
import { readConfig } from './src/config.js';
import { createNotifier } from './src/notify.js';
import { createApp } from './src/app.js';

const config = readConfig();
// On your own computer the list also holds made-up projects. MOCKS=0 shows the page as visitors see it.
if (!process.env.VERCEL && process.env.NODE_ENV !== 'production' && process.env.MOCKS !== '0') config.projects = (await import('./test/projects.mock.js')).mocked();
const notifier = createNotifier(config);
const app = createApp(express(), config, notifier);

if (!process.env.VERCEL) app.listen(config.port, () => {
  console.log(`Crubstone: http://localhost:${config.port}`);
  console.log(`Почта: ${notifier.hasMail ? `${config.mail.to.length} адр.` : 'не настроена'} · Telegram: ${notifier.hasTelegram ? `${config.telegram.chats.length} чат.` : 'не настроен'}`);
});

export default app;
