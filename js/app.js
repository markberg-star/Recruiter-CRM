// app.js — shell: hash router, bottom tab bar, FAB, seeding, SW registration.

import { icon, skeletonList } from './ui.js';
import { ensureSeeded } from './seed.js';
import { openQuickLog } from './quicklog.js';
import * as dashboard from './dashboard.js';
import * as pipeline from './pipeline.js';
import * as people from './people.js';
import * as firms from './firms.js';
import * as questions from './questions.js';
import * as appdetail from './appdetail.js';
import * as settings from './settings.js';

const main = document.getElementById('main');
const fab = document.getElementById('fab');
const tabbar = document.getElementById('tabbar');

const TABS = [
  { hash: '#/home', label: 'Home', icon: 'home' },
  { hash: '#/pipeline', label: 'Pipeline', icon: 'columns' },
  { hash: '#/people', label: 'People', icon: 'people' },
  { hash: '#/firms', label: 'Firms', icon: 'building' },
  { hash: '#/questions', label: 'Questions', icon: 'question' },
];

function renderTabbar(activeKey) {
  tabbar.innerHTML = TABS.map(
    (t) => `
    <button class="tab ${t.hash.includes(activeKey) ? 'active' : ''}" data-nav="${t.hash}" aria-label="${t.label}">
      ${icon(t.icon)}<span>${t.label}</span>
    </button>`
  ).join('');
}

// route table: first path segment → screen module
function parseHash() {
  const h = location.hash || '#/home';
  const parts = h.replace(/^#\//, '').split('/').filter(Boolean);
  return { seg: parts[0] || 'home', id: parts[1], sub: parts[2] };
}

let routeToken = 0;

async function route() {
  const { seg, id, sub } = parseHash();
  const token = ++routeToken;

  // map detail routes onto their owning tab for the active indicator
  const tabKey =
    seg === 'app' ? 'pipeline'
    : seg === 'settings' ? 'home'
    : seg;
  renderTabbar(tabKey);

  // FAB lives on every screen except the prep brief
  const isBrief = seg === 'firms' && sub === 'brief';
  fab.classList.toggle('hidden-fab', isBrief);

  // skeleton only if the screen takes longer than a frame to compute
  const skel = setTimeout(() => {
    main.innerHTML = `<header class="screen-header"><h1 class="screen-title">&nbsp;</h1></header>${skeletonList(5)}`;
  }, 50);

  try {
    switch (seg) {
      case 'home': await dashboard.render(main); break;
      case 'pipeline': await pipeline.render(main); break;
      case 'people': await people.render(main, id); break;
      case 'firms': await firms.render(main, id, sub); break;
      case 'questions': await questions.render(main); break;
      case 'app': await appdetail.render(main, id); break;
      case 'settings': await settings.render(main); break;
      default: location.hash = '#/home'; return;
    }
  } finally {
    clearTimeout(skel);
  }

  // if another navigation raced past us, that render owns the screen
  if (token !== routeToken) return;
  main.scrollTop = 0;
  window.scrollTo(0, 0);
}

// global delegated navigation for anything carrying data-nav
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    e.preventDefault();
    location.hash = nav.dataset.nav;
  }
});

// FAB: quick-log everywhere; on Questions it adds a question (spec §3.5)
fab.addEventListener('click', () => {
  const { seg } = parseHash();
  if (seg === 'questions') questions.openQuestionForm();
  else openQuickLog();
});

window.addEventListener('hashchange', route);
window.addEventListener('app:refresh', route);

// ---- boot ----
(async function boot() {
  fab.innerHTML = icon('plus');
  renderTabbar('home');
  try {
    await ensureSeeded();
  } catch (err) {
    console.error('Seeding failed', err);
  }
  if (!location.hash) location.hash = '#/home';
  await route();

  // PWA: cache-first app shell, versioned cache, skipWaiting in sw.js.
  // Skipped on localhost so local edits show up without cache gymnastics.
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && !isLocal) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker registration failed', err);
    });
  } else if (isLocal && 'serviceWorker' in navigator) {
    // clean up any SW left over from a previous session
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
  }
})();
