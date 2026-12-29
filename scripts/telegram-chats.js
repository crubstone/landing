import { readConfig } from '../src/config.js';

const { token } = readConfig().telegram;
if (!token) { console.error('Сначала впишите TELEGRAM_BOT_TOKEN в .env'); process.exit(1); }
const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`).then(r => r.json());
if (!res.ok) { console.error('Telegram ответил:', res.description); process.exit(1); }
const chats = new Map(res.result.map(u => (u.message ?? u.my_chat_member)?.chat).filter(Boolean).map(c => [c.id, c.title ?? c.first_name ?? c.username]));
if (!chats.size) console.log('Пусто. Напишите боту любое сообщение и запустите ещё раз.');
for (const [id, name] of chats) console.log(id, name);
