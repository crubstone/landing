// Made-up projects that show how the page holds several of them. Seen only on your own computer, see server.js.
import { PROJECTS } from '../src/projects.js';

const art = (body, w = 1280, h = 800) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`;
const box = (x, y, w, h, fill, r = 12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const lines = (x, y, widths, fill, step = 30) => widths.map((w, i) => box(x, y + i * step, w, 12, fill, 6)).join('');
const word = (text, y, fill, size = 150) => `<text x="640" y="${y}" text-anchor="middle" font-family="Onest,system-ui,sans-serif" font-weight="700" font-size="${size}" letter-spacing="-6" fill="${fill}">${text}</text>`;

const chat = art(box(0, 0, 1280, 800, '#eef3f8', 0) + box(0, 0, 360, 800, '#fff', 0)
  + [0, 1, 2, 3, 4, 5].map(i => box(28, 40 + i * 118, 64, 64, i === 1 ? '#1565e6' : '#c3ced9', 32) + lines(112, 54 + i * 118, [150, 210], '#c3ced9')).join('')
  + box(410, 60, 460, 150, '#fff', 20) + lines(440, 96, [380, 330, 210], '#b4c0cc') + box(760, 250, 460, 110, '#1565e6', 20) + lines(790, 286, [390, 260], '#a9c8ff')
  + box(410, 400, 520, 250, '#fff', 20) + lines(440, 436, [420, 300], '#b4c0cc') + box(440, 520, 220, 56, '#e4edfb') + box(680, 520, 220, 56, '#e4edfb') + box(410, 700, 810, 60, '#fff', 30));
const talk = flip => ({ w: 390, h: 844, src: art(box(0, 0, 390, 844, '#eef3f8', 0) + box(0, 0, 390, 96, '#fff', 0) + box(20, 32, 44, 44, '#1565e6', 22) + lines(80, 48, [130], '#b4c0cc')
  + [0, 1, 2, 3].map(i => { const mine = (i + flip) % 2; return box(mine ? 110 : 20, 130 + i * 150, 260, 120, mine ? '#1565e6' : '#fff', 22) + lines(mine ? 134 : 44, 164 + i * 150, [200, 150], mine ? '#a9c8ff' : '#b4c0cc'); }).join('') + box(20, 770, 350, 52, '#fff', 26), 390, 844) });
const screen = (top, back, k) => ({ w: 390, h: 844, src: art(box(0, 0, 390, 844, back, 0) + lines(28, 60, [150], '#cdbd98') + box(28, 100, 334, k ? 200 : 320, top, 26)
  + [0, 1, 2, 3].slice(k ? 0 : 1).map(i => box(28, 330 + i * 116, 334, 96, '#f3e8d0', 20) + box(44, 346 + i * 116, 64, 64, top, 14) + lines(126, 360 + i * 116, [150, 100], '#cdbd98')).join(''), 390, 844) });
const bars = list => art(box(0, 0, 1280, 800, '#f3fbf6', 0) + box(0, 0, 220, 800, '#0b3a27', 0) + lines(36, 60, [110, 140, 120, 130, 90], '#3f7a5f', 52)
  + [0, 1, 2].map(i => box(260 + i * 330, 50, 300, 150, i ? '#fff' : '#2fbf73', 24) + lines(288 + i * 330, 84, [110], i ? '#b9d8c7' : '#a5edc6') + box(288 + i * 330, 122, 170, 38, i ? '#0b3a27' : '#fff', 10)).join('')
  + box(260, 240, 960, 510, '#fff', 24) + list.map((h, i) => box(310 + i * 112, 710 - h, 70, h, i === 7 ? '#2fbf73' : '#bfe9d2', 14)).join(''));
const gear = (x, y, r, fill, hole, way) => `<g transform="translate(${x} ${y})"><g class="${way}"><circle r="${r * .8}" fill="${fill}"/><circle r="${r * .84}" fill="none" stroke="${fill}" stroke-width="${r * .34}" stroke-dasharray="${2 * Math.PI * r * .84 / 24}"/><circle r="${r * .34}" fill="${hole}"/></g></g>`;
const turning = '<style>@media (prefers-reduced-motion:no-preference){.r{animation:t 40s linear infinite}.l{animation:t 28s linear infinite reverse}}@keyframes t{to{transform:rotate(1turn)}}</style>';

const MOCKS = [
  {
    id: 'mock-bot', name: 'Mock bot', kind: 'Telegram bot', motion: 'chat', colors: { bg: '#cfdeed', ink: '#0f2236', soft: '#3d5570', accent: '#1565e6', on: '#fff' },
    cover: art(box(0, 0, 1280, 800, '#1565e6', 0) + box(-80, 90, 460, 150, '#2f78ec', 60) + box(900, 560, 520, 150, '#2f78ec', 60) + box(250, 270, 780, 250, '#fff', 90) + '<path d="M300 440v150l130-90z" fill="#fff"/>' + word('mock bot', 445, '#1565e6')),
    title: 'Mock bot takes orders in a chat', text: 'A test project. A Telegram bot takes orders, answers common questions and passes the rest to a manager.', url: 'https://example.com/', open: 'Open the bot',
    shots: [{ src: chat, w: 1280, h: 800, text: 'A test caption about the chat window and quick answers.' }, { phones: [talk(0), talk(1)], text: 'A test caption about the same talk on a phone.' }],
  },
  {
    id: 'mock-app', name: 'Mock app', kind: 'Mobile app', motion: 'slide', colors: { bg: '#f2b84b', ink: '#17130c', soft: '#4d3c17', accent: '#e2574c', on: '#ffffff' },
    cover: art(box(0, 0, 1280, 800, '#f2b84b', 0) + `<circle cx="1080" cy="130" r="230" fill="#e2574c"/><circle cx="170" cy="720" r="260" fill="#f7cd7a"/>` + word('mock app', 450, '#17130c', 190)),
    title: 'Mock app brings dinner to the door', text: 'A test project. A delivery app for iOS and Android.', url: 'https://example.com/', open: 'Open the app',
    shots: [{ phones: [screen('#e2574c', '#fff6e3', 0), screen('#f2b84b', '#fff', 1)], text: 'A test caption about the menu and the order.' }, { phones: [screen('#7a9a5b', '#fff', 1), screen('#e2574c', '#fff6e3', 0)], text: 'A test caption about the courier and the payment.' }],
  },
  {
    id: 'mock-board', name: 'Mock automation', kind: 'Business automation', motion: 'grow', colors: { bg: '#2fbf73', ink: '#06281a', soft: '#0a3a26', accent: '#e9ff70', on: '#06281a' },
    cover: art(turning + box(0, 0, 1280, 800, '#2fbf73', 0) + gear(1090, 200, 270, '#6fe0a3', '#2fbf73', 'r') + gear(150, 640, 240, '#1c9c59', '#2fbf73', 'l') + word('mockmation', 450, '#06281a', 180)),
    title: 'Mock automation does the daily report by itself', text: 'A test project without a link, because work for a client is often private. It collects orders from three shops, checks stock and sends a report every morning.',
    shots: [{ src: bars([210, 280, 240, 330, 300, 390, 350, 420]), w: 1280, h: 800, text: 'A test caption about sales for the week.' }, { src: bars([400, 360, 380, 290, 310, 240, 260, 180]), w: 1280, h: 800, text: 'A test caption about stock that is running out.' }],
  },
];
export const mocked = () => [...PROJECTS, ...MOCKS];
