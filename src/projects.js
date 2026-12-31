// Our work, in order. Every project is a card in the list and a page of its own that opens from the card.
//   cover   banner with the logo, 16:10, at least 1280×800, the logo in the middle
//   colors  bg: page, ink: text, soft: quieter text, accent: button, on: text on the button
//   motion  how the page comes to life: type, chat, slide or grow, see "Project pages" in style.css
//   shots   { src, w, h, text } for a wide picture, { phones: [{ src, w, h }], text } for phone screens,
//           art: a drawing from src/art.js beside the text
export const PROJECTS = [
  {
    id: 'scribo', name: 'Scribo', kind: 'Blogging platform', cover: '/img/scribo-cover.svg', motion: 'type',
    colors: { bg: '#ffffff', ink: '#111111', soft: '#55585f', accent: '#3d86ff', on: '#ffffff' },
    title: 'Write, comment and talk in one place',
    text: 'Our own blogging platform, from the first idea to the servers. People write posts, comment and message each other in real time.',
    url: 'https://scribo.pp.ua/', open: 'Open Scribo',
    shots: [
      { art: 'write', src: '/img/scribo-feed.jpg', w: 1466, h: 916, text: 'Posts hold text, media and link previews. Likes, comments and saved posts are right under them.' },
      { art: 'letter', src: '/img/scribo-messages.jpg', w: 1800, h: 1125, text: 'Direct and group chats live next to the feed, so nobody has to switch to another messenger.' },
      { art: 'plane', phones: [{ src: '/img/scribo-phone.jpg', w: 780, h: 1688 }, { src: '/img/scribo-phone-light.jpg', w: 780, h: 1688 }], text: 'It works just as well on a phone, in a dark or a light theme, and lets you know about new messages.' },
      { art: 'face', src: '/img/scribo-design.jpg', w: 2000, h: 1250, text: 'Colors, buttons and forms come from one design system, so every page looks and works the same.' },
    ],
  },
];
