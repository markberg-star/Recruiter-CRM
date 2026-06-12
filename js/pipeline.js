// pipeline.js — Pipeline tab (spec §3.2). Horizontal scroll-snap columns at
// ~85% width. No drag-and-drop (unreliable on mobile Safari): tap a card →
// bottom sheet with stage buttons. Terminal stages collapse into "Closed".

import * as db from './db.js';
import { todayISO, daysBetween, needsReferral, isTerminal } from './derive.js';
import { ACTIVE_STAGES, TERMINAL_STAGES, ALL_STAGES, STAGE_LABELS } from './constants.js';
import {
  esc, icon, fmtRel, openSheet, toast, refreshApp, emptyState, field, selectHTML,
  appDisplayName,
} from './ui.js';
import { TIERS } from './constants.js';

export async function render(main) {
  const { companies, applications } = await db.loadAll();
  const today = todayISO();
  const companyById = new Map(companies.map((c) => [c.id, c]));

  const card = (a) => {
    const co = companyById.get(a.companyId);
    const dl = a.deadline && !isTerminal(a.stage) ? daysBetween(today, a.deadline) : null;
    const showDeadline = dl != null && dl >= 0 && dl <= 14;
    const overdueDl = dl != null && dl < 0;
    const nLinked = (a.linkedPeopleIds || []).length;
    const stageColor = isTerminal(a.stage) ? `var(--st-${a.stage === 'offer' ? 'offer' : 'closed'})` : `var(--st-${a.stage})`;
    return `
      <button class="kb-card" data-app="${a.id}" style="--stage-c:${stageColor}">
        <div class="co">${esc(co?.name || '')}</div>
        <div class="prog">${esc(a.program)}${a.role ? ' · ' + esc(a.role) : ''}</div>
        <div class="meta-row">
          ${isTerminal(a.stage) ? `<span class="badge ${a.stage === 'offer' ? 'badge-green' : 'badge-neutral'}">${esc(STAGE_LABELS[a.stage])}</span>` : ''}
          ${showDeadline ? `<span class="badge ${dl <= 3 ? 'badge-amber' : 'badge-neutral'}">${icon('calendar')} ${esc(fmtRel(a.deadline, today))}</span>` : ''}
          ${overdueDl ? `<span class="badge badge-red">${icon('calendar')} passed</span>` : ''}
          ${nLinked ? `<span class="badge badge-neutral">${icon('link')} ${nLinked}</span>` : ''}
          ${needsReferral(a) && !isTerminal(a.stage) ? `<span class="badge badge-amber">${icon('warning')} no referral</span>` : ''}
          ${a.matchScore != null ? `<span class="badge ${a.matchScore >= 70 ? 'badge-green' : 'badge-neutral'}">${a.matchScore}% match</span>` : ''}
        </div>
      </button>`;
  };

  const column = (key, label, apps) => `
    <div class="kb-col">
      <div class="kb-col-head" style="--stage-c:var(--st-${key})">
        <span class="dot" style="background:var(--stage-c)"></span>
        ${esc(label)} <span class="count">${apps.length}</span>
      </div>
      <div class="kb-cards">
        ${apps.length ? apps.map(card).join('') : `<div class="kb-empty">Nothing here</div>`}
      </div>
    </div>`;

  const closed = applications
    .filter((a) => isTerminal(a.stage))
    .sort((a, b) => (b.stageHistory?.at(-1)?.date || '').localeCompare(a.stageHistory?.at(-1)?.date || ''));

  main.innerHTML = `
    <header class="screen-header">
      <h1 class="screen-title">Pipeline</h1>
      <button class="header-btn" data-act="add" aria-label="Add application">${icon('plus')}</button>
    </header>
    ${
      applications.length
        ? `<div class="kanban">
        ${ACTIVE_STAGES.map((s) =>
          column(s, STAGE_LABELS[s], applications.filter((a) => a.stage === s).sort(byDeadline))
        ).join('')}
        ${column('closed', 'Closed', closed)}
      </div>`
        : emptyState({
            iconName: 'columns',
            text: 'No applications yet',
            hint: 'Add each program you’re applying to and move it through the stages.',
            btnLabel: 'Add Application',
            btnAction: 'add-app',
          })
    }`;

  // land on the first column that actually has cards. Applied twice: once on
  // the next frame, once after scroll restoration may have reset it to 0.
  const kanban = main.querySelector('.kanban');
  if (kanban) {
    const snapToFirst = () => {
      if (kanban.scrollLeft !== 0 || !kanban.isConnected) return; // user already scrolled
      const firstWithCards = [...kanban.querySelectorAll('.kb-col')].find((col) =>
        col.querySelector('.kb-card')
      );
      if (firstWithCards) kanban.scrollLeft = Math.max(0, firstWithCards.offsetLeft - 24);
    };
    requestAnimationFrame(snapToFirst);
    setTimeout(snapToFirst, 180);
  }

  main.onclick = (e) => {
    if (e.target.closest('[data-act="add"], [data-empty-action="add-app"]')) return openApplicationForm();
    const cardBtn = e.target.closest('[data-app]');
    if (cardBtn) openStageSheet(Number(cardBtn.dataset.app));
  };
}

function byDeadline(a, b) {
  return (a.deadline || '9999').localeCompare(b.deadline || '9999');
}

// Tap a card → stage buttons + link to detail (spec: no drag-and-drop).
async function openStageSheet(appId) {
  const [app, companies] = await Promise.all([db.get('applications', appId), db.getAll('companies')]);
  if (!app) return;
  const co = companies.find((c) => c.id === app.companyId);

  const sheet = openSheet({
    title: appDisplayName(co?.name, app.program),
    content: `
      <p class="row-sub" style="margin-bottom:12px">${esc(app.role)}</p>
      <div class="stage-grid">
        ${ALL_STAGES.map(
          (s) => `
          <button class="stage-opt ${s === app.stage ? 'current' : ''}" data-stage="${s}">
            <span class="dot" style="background:var(--st-${TERMINAL_STAGES.includes(s) && s !== 'offer' ? 'closed' : s})"></span>
            ${esc(STAGE_LABELS[s])}
            ${s === app.stage ? `<span style="margin-left:auto">${icon('check')}</span>` : ''}
          </button>`
        ).join('')}
      </div>
      <button class="btn btn-secondary btn-block" data-act="detail" style="margin-top:14px">View details ${icon('chevronRight')}</button>`,
  });

  sheet.body.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act="detail"]')) {
      sheet.close(true);
      location.hash = `#/app/${appId}`;
      return;
    }
    const btn = e.target.closest('[data-stage]');
    if (!btn) return;
    const stage = btn.dataset.stage;
    if (stage !== app.stage) {
      await setStage(app, stage);
      toast(`Moved to ${STAGE_LABELS[stage]}`);
      refreshApp();
    }
    sheet.close();
  });
}

// Stage change always appends to stageHistory with today's date (spec §3.2).
export async function setStage(app, stage) {
  app.stage = stage;
  app.stageHistory = app.stageHistory || [];
  app.stageHistory.push({ stage, date: todayISO() });
  await db.put('applications', app);
}

// ---- add / edit application form (also used from firm page & app detail) ----

export async function openApplicationForm({ companyId = null, app = null } = {}) {
  const companies = await db.getAll('companies');
  const editing = !!app;
  const today = todayISO();

  const companyOptions = [
    ...companies.map((c) => ({ key: c.id, label: c.name })),
    { key: '__new', label: '＋ New firm…' },
  ];
  const selectedCo = app?.companyId ?? companyId ?? companies[0]?.id ?? '__new';

  const sheet = openSheet({
    title: editing ? 'Edit application' : 'New application',
    content: `
      <form data-app-form>
        ${field('Firm', selectHTML('companyId', companyOptions, selectedCo))}
        <div data-new-firm class="hidden">
          ${field('New firm name', `<input class="input" name="newFirmName" placeholder="KPMG" autocomplete="off">`)}
          ${field('Tier', selectHTML('newFirmTier', TIERS, 'big4'))}
        </div>
        ${field('Program', `<input class="input" name="program" required value="${esc(app?.program || '')}" placeholder="PwC Start" autocomplete="off">`)}
        ${field('Role', `<input class="input" name="role" value="${esc(app?.role || '')}" placeholder="Audit Intern" autocomplete="off">`)}
        <div class="form-grid-2">
          ${field('Location', `<input class="input" name="location" value="${esc(app?.location || '')}" placeholder="Miami, FL" autocomplete="off">`)}
          ${field('Deadline', `<input class="input" type="date" name="deadline" value="${esc(app?.deadline || '')}">`)}
        </div>
        ${editing ? '' : field('Stage', selectHTML('stage', ALL_STAGES.map((s) => ({ key: s, label: STAGE_LABELS[s] })), 'researching'))}
        <button class="btn btn-primary btn-block" type="submit">${editing ? 'Save changes' : 'Add application'}</button>
        ${editing ? `<button class="btn btn-danger btn-block" type="button" data-act="delete">${icon('trash')} Delete application</button>` : ''}
      </form>`,
  });

  const form = sheet.body.querySelector('[data-app-form]');
  const newFirmBox = form.querySelector('[data-new-firm]');
  const companySelect = form.querySelector('[name="companyId"]');
  const syncNewFirm = () => newFirmBox.classList.toggle('hidden', companySelect.value !== '__new');
  companySelect.addEventListener('change', syncNewFirm);
  syncNewFirm();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const program = String(f.get('program')).trim();
    if (!program) return;

    let coId = companySelect.value === '__new' ? null : Number(companySelect.value);
    if (companySelect.value === '__new') {
      const firmName = String(f.get('newFirmName')).trim();
      if (!firmName) { form.querySelector('[name="newFirmName"]').focus(); return; }
      coId = await db.add('companies', {
        name: firmName, tier: String(f.get('newFirmTier')), location: '', notes: '', createdAt: today,
      });
    }

    if (editing) {
      Object.assign(app, {
        companyId: coId,
        program,
        role: String(f.get('role')).trim(),
        location: String(f.get('location')).trim(),
        deadline: String(f.get('deadline')),
      });
      await db.put('applications', app);
    } else {
      const stage = String(f.get('stage'));
      await db.add('applications', {
        companyId: coId,
        program,
        role: String(f.get('role')).trim(),
        location: String(f.get('location')).trim(),
        deadline: String(f.get('deadline')),
        stage,
        stageHistory: [{ stage, date: today }],
        linkedPeopleIds: [],
        matchScore: null,
        matchGaps: [],
        jdText: '',
        notes: '',
        createdAt: today,
      });
    }
    sheet.close();
    toast(editing ? 'Application updated' : 'Application added');
    refreshApp();
  });

  sheet.body.querySelector('[data-act="delete"]')?.addEventListener('click', async () => {
    sheet.close(true);
    const { confirmSheet } = await import('./ui.js');
    const ok = await confirmSheet({
      title: 'Delete application?',
      message: `${app.program} and its stage history will be removed.`,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    await db.del('applications', app.id);
    toast('Application deleted');
    location.hash = '#/pipeline';
    refreshApp();
  });
}
