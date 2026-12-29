import express from 'express';
import { readConfig } from './src/config.js';
import { createNotifier } from './src/notify.js';
import { createApp } from './src/app.js';

const config = readConfig(), notifier = createNotifier(config);
const app = createApp(express(), config, notifier);

if (!process.env.VERCEL) app.listen(config.port, () => {
  console.log(`Crubstone: http://localhost:${config.port}`);
  console.log(`Почта: ${notifier.hasMail ? `${config.mail.to.length} адр.` : 'не настроена'} · Telegram: ${notifier.hasTelegram ? `${config.telegram.chats.length} чат.` : 'не настроен'}`);
});

export default app;
