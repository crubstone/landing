// Our work, in order. Every project is a card in the list and a page of its own that opens from the card.
//   cover   banner with the logo, 16:10, at least 1280×800, the logo in the middle
//   colors  bg: page, ink: text, soft: quieter text, accent: button, on: text on the button
//   motion  how the page comes to life: type, chat, slide or grow, see "Project pages" in style.css
//   shots   { src, w, h, title, text } for a wide picture, { phones: [{ src, w, h }], title, text } for phone screens,
//           { grid: [{ src, w, h }], title, text } for a big picture and two smaller ones beside it,
//           title: what we built, text: how it works; art: a drawing from src/art.js beside the text
//   note    a small line under the last picture
export const PROJECTS = [
  {
    id: 'scribo', name: 'Scribo', kind: 'Blogging platform', cover: '/img/scribo-cover.svg', motion: 'type',
    colors: { bg: '#ffffff', ink: '#111111', soft: '#55585f', accent: '#3d86ff', on: '#ffffff' },
    title: 'A whole social platform, built from zero',
    text: 'Scribo is our own product. We designed it, wrote the code and run the servers. Everything below already works there.',
    url: 'https://scribo.pp.ua/', open: 'Open Scribo',
    shots: [
      { art: 'write', src: '/img/scribo-feed.jpg', w: 2000, h: 1277, title: 'Design drawn from scratch', text: 'We started from an empty page, not from a template. Colors, type, icons and every screen follow what people come here to do: read and write.' },
      { art: 'face', phones: [{ src: '/img/scribo-phone.jpg', w: 780, h: 1688 }, { src: '/img/scribo-phone-light.jpg', w: 780, h: 1688 }], title: 'At home on a phone', text: 'Every screen is designed for a phone as well as a laptop, in a light and a dark theme. A link in a chat opens into a small preview.' },
      { art: 'post', src: '/img/scribo-video.jpg', w: 2000, h: 1385, title: 'Posts that start a talk', text: 'One post can hold text, photos and video. People comment, reply and mention each other, and a green dot shows who is online.' },
      { art: 'plane', src: '/img/scribo-messages.jpg', w: 2000, h: 1417, title: 'Messages and events in real time', text: 'Group chats, replies, reactions and typing appear at once, without reloading the page.' },
      { art: 'bell', src: '/img/scribo-notifications.jpg', w: 2000, h: 1154, title: 'Nobody misses the news', text: 'Likes, comments, mentions and new followers come together in one list. Similar ones are grouped, and a mention can be answered right there.' },
      { art: 'letter', grid: [{ src: '/img/scribo-signup.jpg', w: 1650, h: 1740 }, { src: '/img/scribo-code.jpg', w: 1400, h: 1060 }, { src: '/img/scribo-login.jpg', w: 1400, h: 1060 }], title: 'Sign-up in three steps', text: 'An email, a code and a few words about yourself. People can also use Google, and every step has its own drawing.' },
      { art: 'shield', src: '/img/scribo-sessions.jpg', w: 2000, h: 1154, title: 'Accounts under control', text: 'The settings show every device that is signed in, with its place and time. Any session can be ended with one click.' },
      { art: 'plug', grid: [{ src: '/img/scribo-push.jpg', w: 1250, h: 1290 }, { src: '/img/scribo-google.jpg', w: 1060, h: 797 }, { src: '/img/scribo-youtube.jpg', w: 1300, h: 978 }], title: 'Connected to other services', text: 'Scribo works with push notifications, Google sign-in, email and video from YouTube, Vimeo and Twitch.' },
      { art: 'panel', src: '/img/scribo-admin.jpg', w: 2200, h: 1340, title: 'An admin panel to run it all', text: 'Visits, active people and new sign-ups for any dates. Users, administrators and support requests are in the next tabs.' },
      { art: 'log', src: '/img/scribo-logs.jpg', w: 2000, h: 1383, title: 'You always know what happened', text: 'The log shows who did what and when, and marks too many sign-in attempts.' },
      { art: 'disk', src: '/img/scribo-backups.jpg', w: 2000, h: 1385, title: 'A fresh copy every day', text: 'Backups run on a schedule. An administrator can also make one by hand, download it or restore the site from the same page.' },
    ],
    note: 'The people and posts in the pictures are made up. Video: Big Buck Bunny, © Blender Foundation, CC BY 3.0.',
  },
];
