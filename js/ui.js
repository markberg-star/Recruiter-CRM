// ui.js — shared components: icons, sheets, toasts, chips, rings, empty states,
// date formatting, swipe-to-complete.

import { todayISO, daysBetween } from './derive.js';

// ---------- escaping ----------

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------- icons (SF Symbols-style, 24px grid, consistent 1.8 stroke) ----------

const ICON_PATHS = {
  home: '<path d="M4 11.5 12 4.5l8 7"/><path d="M6 10.5V19a1 1 0 0 0 1 1h3v-5h4v5h3a1 1 0 0 0 1-1v-8.5"/>',
  columns: '<rect x="3.5" y="4.5" width="5.4" height="15" rx="1.4"/><rect x="11" y="4.5" width="5.4" height="11" rx="1.4"/><rect x="18.4" y="4.5" width="2.6" height="8" rx="1.3"/>',
  people: '<circle cx="9" cy="8.2" r="3.2"/><path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="16.8" cy="9" r="2.4"/><path d="M16.6 14.6c2.3.3 3.9 2 3.9 4.4"/>',
  building: '<rect x="5" y="3.5" width="11" height="17" rx="1.2"/><path d="M16 9.5h3a1 1 0 0 1 1 1v10"/><path d="M3.5 20.5h17"/><path d="M8 7.5h2M11.5 7.5h2M8 11h2M11.5 11h2M8 14.5h2M11.5 14.5h2"/><path d="M9.5 17.5h2v3h-2z"/>',
  question: '<path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8.5L7 20.5v-4H4.5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/><path d="M9.8 9.3c.3-1 1.2-1.6 2.3-1.6 1.3 0 2.3.8 2.3 2 0 1.5-2.2 1.7-2.2 3"/><circle cx="12.1" cy="14.9" r=".4" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2m0 12.6v2.2M3.5 12h2.2m12.6 0h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4.5 7.5 7.5 6 7.5-6"/>',
  coffee: '<path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8z"/><path d="M16 9.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 5c0-1 .8-1 .8-2M11.5 5c0-1 .8-1 .8-2"/>',
  flag: '<path d="M6 21V4"/><path d="M6 5h12l-2.5 3.5L18 12H6"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v2.5M9 20.5h6"/>',
  presentation: '<path d="M3.5 4.5h17"/><rect x="5" y="4.5" width="14" height="10" rx="1"/><path d="m12 14.5-4 5M12 14.5l4 5M12 14.5v.01"/><path d="M8.5 11l2-2 1.8 1.4L15.5 7.6"/>',
  linkedin: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.2 10.5v6M8.2 7.8v.01"/><path d="M11.5 16.5v-6m0 2.2c0-1.4 1-2.2 2.2-2.2s2.1.9 2.1 2.3v3.7"/>',
  dots: '<circle cx="6" cy="12" r=".8" fill="currentColor"/><circle cx="12" cy="12" r=".8" fill="currentColor"/><circle cx="18" cy="12" r=".8" fill="currentColor"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  chevronRight: '<path d="m9.5 5.5 7 6.5-7 6.5"/>',
  chevronLeft: '<path d="m14.5 5.5-7 6.5 7 6.5"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4.5 4.5"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 9.5h16M8 3.5v3.5M16 3.5v3.5"/>',
  warning: '<path d="M12 4.5 21 19.5H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".4" fill="currentColor" stroke="none"/>',
  snowflake: '<path d="M12 3v18M5 7l14 10M19 7 5 17M9.5 4.5 12 6.5l2.5-2M9.5 19.5l2.5-2 2.5 2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
  doc: '<path d="M6.5 3.5h7L18.5 9v10.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M13 3.5V9h5.5"/><path d="M9 13h6M9 16.5h6"/>',
  download: '<path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5"/><path d="M4.5 19.5h15"/>',
  trash: '<path d="M5 7h14M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2"/><path d="M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12"/><path d="M10 11v5.5M14 11v5.5"/>',
  sparkle: '<path d="M12 4.5 13.6 10 19 11.5 13.6 13 12 18.5 10.4 13 5 11.5 10.4 10z"/>',
  pencil: '<path d="m14.5 5.5 4 4L8 20l-4.5.5L4 16z"/><path d="m13 7 4 4"/>',
  phone: '<path d="M6.5 4.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5C10.5 18.6 5.4 13.5 5 7.1A1.5 1.5 0 0 1 6.5 4.5z"/>',
};

export function icon(name, cls = '') {
  const path = ICON_PATHS[name] || ICON_PATHS.dots;
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

// ---------- date formatting ----------
// Relative within a week ("2d ago", "in 3 days"), absolute beyond ("Sep 15").

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function fmtShort(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00');
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function fmtRel(iso, today = todayISO()) {
  if (!iso) return '';
  const diff = daysBetween(today, iso); // positive = future
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  if (diff > 1 && diff <= 7) return `in ${diff} days`;
  if (diff < -1 && diff >= -7) return `${-diff}d ago`;
  return fmtShort(iso);
}

// Compact "Nd" for days-since counters in list rows.
export function fmtDays(days) {
  if (days <= 0) return 'today';
  return `${days}d`;
}

// ---------- avatar ----------

export function avatar(name, cls = '') {
  const parts = String(name || '?').trim().split(/\s+/);
  const initials = (parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '');
  // Stable hue from name so each person keeps their color
  let h = 0;
  for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `<span class="avatar ${cls}" style="--av-h:${h}">${esc(initials.toUpperCase())}</span>`;
}

// ---------- toast ----------

let toastTimer = null;
export function toast(message, iconName = 'check') {
  const root = document.getElementById('toast-root');
  root.innerHTML = `<div class="toast">${icon(iconName)}<span>${esc(message)}</span></div>`;
  const node = root.firstElementChild;
  requestAnimationFrame(() => node.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.classList.remove('show');
    setTimeout(() => node.remove(), 250);
  }, 2600);
}

// ---------- bottom sheet ----------
// Slides up with dimmed backdrop, drag handle, drag-to-dismiss, keyboard
// avoidance via visualViewport. Returns { el, body, close, setTitle }.

let activeSheet = null;

export function openSheet({ title = '', content = '', onClose = null } = {}) {
  closeSheet(true); // only one sheet at a time, close instantly

  const root = document.getElementById('sheet-root');
  root.innerHTML = `
    <div class="sheet-backdrop"></div>
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-grip-zone"><div class="sheet-grip"></div></div>
      <div class="sheet-title-row${title ? '' : ' hidden'}"><h2 class="sheet-title">${esc(title)}</h2></div>
      <div class="sheet-body"></div>
    </div>`;
  const backdrop = root.querySelector('.sheet-backdrop');
  const sheet = root.querySelector('.sheet');
  const body = root.querySelector('.sheet-body');
  if (typeof content === 'string') body.innerHTML = content;
  else if (content) body.appendChild(content);

  requestAnimationFrame(() => {
    backdrop.classList.add('show');
    sheet.classList.add('show');
  });

  function close(instant = false) {
    if (activeSheet !== handle) return;
    activeSheet = null;
    window.visualViewport?.removeEventListener('resize', onViewport);
    if (instant) {
      root.innerHTML = '';
    } else {
      backdrop.classList.remove('show');
      sheet.classList.remove('show');
      setTimeout(() => { if (!activeSheet) root.innerHTML = ''; }, 220);
    }
    onClose?.();
  }

  backdrop.addEventListener('click', () => close());

  // Drag-to-dismiss from the grip zone / title row
  let startY = null, curY = 0, dragging = false;
  const dragTargets = [sheet.querySelector('.sheet-grip-zone'), sheet.querySelector('.sheet-title-row')];
  for (const t of dragTargets) {
    t.addEventListener('touchstart', (e) => {
      startY = e.touches[0].clientY; dragging = true; curY = 0;
      sheet.style.transition = 'none';
    }, { passive: true });
  }
  window.addEventListener('touchmove', (e) => {
    if (!dragging || startY == null) return;
    curY = Math.max(0, e.touches[0].clientY - startY);
    sheet.style.transform = `translateY(${curY}px)`;
  }, { passive: true });
  window.addEventListener('touchend', () => {
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = '';
    if (curY > 110) close();
    else sheet.style.transform = '';
    startY = null;
  });

  // Keyboard avoidance: lift the sheet above the iOS keyboard
  function onViewport() {
    const vv = window.visualViewport;
    if (!vv) return;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    sheet.style.setProperty('--kb', kb + 'px');
  }
  window.visualViewport?.addEventListener('resize', onViewport);

  const handle = { el: sheet, body, close, setTitle(t) {
    const row = sheet.querySelector('.sheet-title-row');
    row.classList.toggle('hidden', !t);
    sheet.querySelector('.sheet-title').textContent = t;
  } };
  activeSheet = handle;
  return handle;
}

export function closeSheet(instant = false) {
  activeSheet?.close(instant);
}

// Simple destructive-action confirmation sheet.
export function confirmSheet({ title, message, confirmLabel = 'Confirm', danger = true }) {
  return new Promise((resolve) => {
    const sheet = openSheet({
      title,
      content: `
        <p class="confirm-msg">${esc(message)}</p>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-block" data-act="yes">${esc(confirmLabel)}</button>
        <button class="btn btn-ghost btn-block" data-act="no">Cancel</button>`,
      onClose: () => resolve(false),
    });
    sheet.body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'yes') { resolve(true); }
      sheet.close();
    });
  });
}

// ---------- match score ring ----------

export function scoreRing(score, size = 96) {
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score ?? 0));
  const dash = (pct / 100) * c;
  return `
    <div class="ring" style="width:${size}px;height:${size}px">
      <svg viewBox="0 0 ${size} ${size}">
        <circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="8" fill="none"/>
        <circle class="ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="8" fill="none"
          stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}"
          transform="rotate(-90 ${size / 2} ${size / 2})" stroke-linecap="round"/>
      </svg>
      <span class="ring-num">${score == null ? '–' : pct}</span>
    </div>`;
}

// ---------- chips & badges ----------

export function chips(items, cls) {
  if (!items?.length) return '';
  return `<div class="chip-row">${items
    .map((t) => `<span class="chip ${cls}">${esc(t)}</span>`)
    .join('')}</div>`;
}

// ---------- empty state ----------

export function emptyState({ iconName = 'sparkle', text, hint = '', btnLabel = null, btnAction = null }) {
  return `
    <div class="empty-state">
      <div class="empty-icon">${icon(iconName)}</div>
      <p class="empty-text">${esc(text)}</p>
      ${hint ? `<p class="empty-hint">${esc(hint)}</p>` : ''}
      ${btnLabel ? `<button class="btn btn-primary" data-empty-action="${esc(btnAction)}">${esc(btnLabel)}</button>` : ''}
    </div>`;
}

// ---------- skeleton ----------

export function skeletonList(rows = 4) {
  let out = '<div class="skeleton-wrap">';
  for (let i = 0; i < rows; i++) {
    out += `<div class="skel-row"><div class="skel skel-circle"></div><div class="skel-lines"><div class="skel skel-line w60"></div><div class="skel skel-line w35"></div></div></div>`;
  }
  return out + '</div>';
}

// ---------- swipe-right to complete ----------
// Attach to a row: swipe right reveals a green check; past threshold,
// plays a check animation then calls onComplete.

export function attachSwipeComplete(row, onComplete) {
  const inner = row.querySelector('.swipe-inner');
  let startX = null, startY = null, dx = 0, locked = null, justSwiped = false;

  // a horizontal swipe must not also fire the row's tap action
  row.addEventListener('click', (e) => {
    if (justSwiped) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  row.insertAdjacentHTML(
    'afterbegin',
    `<div class="swipe-reveal">${icon('check')}</div>`
  );

  row.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    dx = 0; locked = null;
    inner.style.transition = 'none';
  }, { passive: true });

  row.addEventListener('touchmove', (e) => {
    if (startX == null) return;
    const mx = e.touches[0].clientX - startX;
    const my = e.touches[0].clientY - startY;
    if (locked == null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
    }
    if (locked !== 'x') return;
    dx = Math.max(0, mx); // right only
    inner.style.transform = `translateX(${dx}px)`;
    row.classList.toggle('swipe-armed', dx > row.offsetWidth * 0.3);
  }, { passive: true });

  row.addEventListener('touchend', () => {
    if (startX == null) return;
    inner.style.transition = '';
    if (locked === 'x' && dx > 8) {
      justSwiped = true;
      setTimeout(() => { justSwiped = false; }, 350);
    }
    const threshold = row.offsetWidth * 0.3;
    if (locked === 'x' && dx > threshold) {
      row.classList.add('swipe-done');
      inner.style.transform = `translateX(${row.offsetWidth}px)`;
      setTimeout(() => onComplete(), 260);
    } else {
      inner.style.transform = '';
      row.classList.remove('swipe-armed');
    }
    startX = null;
  });
}

// "PwC" + "PwC Start" → "PwC Start", not "PwC PwC Start".
export function appDisplayName(companyName, program) {
  const co = companyName || '';
  if (program.toLowerCase().startsWith(co.toLowerCase()) && co) return program;
  return `${co} ${program}`.trim();
}

// Re-render the current route after a data change (app.js listens).
export function refreshApp() {
  window.dispatchEvent(new Event('app:refresh'));
}

// ---------- misc form helpers ----------

export function selectHTML(name, options, selected, { allowEmpty = null } = {}) {
  const opts = [];
  if (allowEmpty != null) opts.push(`<option value="">${esc(allowEmpty)}</option>`);
  for (const o of options) {
    opts.push(
      `<option value="${esc(o.key)}"${String(o.key) === String(selected) ? ' selected' : ''}>${esc(o.label)}</option>`
    );
  }
  return `<select class="input" name="${esc(name)}">${opts.join('')}</select>`;
}

export function field(label, inner) {
  return `<label class="field"><span class="field-label">${esc(label)}</span>${inner}</label>`;
}
