// firms.js — Firms tab (spec §3.3): list → company page (the pre-interview
// prep surface) → full-screen Prep Brief view of the same data.

import * as db from './db.js';
import { todayISO, daysBetween, lastContactMap, daysSinceContact, isCold } from './derive.js';
import {
  TIERS, TIER_LABELS, STAGE_LABELS, ROUND_LABELS, QUESTION_TYPE_LABELS,
  INTERACTION_LABELS, ROLE_LABELS,
} from './constants.js';
import {
  esc, icon, avatar, fmtRel, fmtShort, fmtDays, openSheet, confirmSheet, toast,
  refreshApp, emptyState, field, selectHTML,
} from './ui.js';

export async function render(main, id, sub) {
  if (id && sub === 'brief') return renderBrief(main, Number(id));
  if (id) return renderDetail(main, Number(id));
  return renderList(main);
}

async function renderList(main) {
  const { companies, people, applications } = await db.loadAll();

  const rows = [...companies]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => {
      const nApps = applications.filter((a) => a.companyId === c.id).length;
      const nPeople = people.filter((p) => p.companyId === c.id).length;
      return `
      <button class="row" data-nav="#/firms/${c.id}">
        <span class="row-main">
          <span class="row-title">${esc(c.name)}</span>
          <span class="row-sub">${esc(c.location || '')}${c.location && (nApps || nPeople) ? ' · ' : ''}${nApps ? `${nApps} app${nApps > 1 ? 's' : ''}` : ''}${nApps && nPeople ? ' · ' : ''}${nPeople ? `${nPeople} ${nPeople > 1 ? 'people' : 'person'}` : ''}</span>
        </span>
        <span class="badge badge-neutral">${esc(TIER_LABELS[c.tier] || '')}</span>
        ${icon('chevronRight', 'row-chevron')}
      </button>`;
    })
    .join('<div class="divider"></div>');

  main.innerHTML = `
    <header class="screen-header">
      <h1 class="screen-title">Firms</h1>
      <button class="header-btn" data-act="add" aria-label="Add firm">${icon('plus')}</button>
    </header>
    ${
      companies.length
        ? `<div class="card card-list">${rows}</div>`
        : emptyState({
            iconName: 'building',
            text: 'No firms yet',
            hint: 'Add the firms you’re targeting — applications, people, and questions all hang off them.',
            btnLabel: 'Add Firm',
            btnAction: 'add-firm',
          })
    }`;

  main.onclick = (e) => {
    if (e.target.closest('[data-act="add"], [data-empty-action="add-firm"]')) openCompanyForm();
  };
}

async function renderDetail(main, id) {
  const data = await db.loadAll();
  const company = data.companies.find((c) => c.id === id);
  if (!company) { location.hash = '#/firms'; return; }
  const today = todayISO();
  const lastContacts = lastContactMap(data.interactions);
  const personById = new Map(data.people.map((p) => [p.id, p]));

  const apps = data.applications.filter((a) => a.companyId === id);
  const people = data.people.filter((p) => p.companyId === id);
  const questions = data.questions.filter((q) => q.companyId === id);
  const peopleIds = new Set(people.map((p) => p.id));
  const recent = data.interactions
    .filter((it) => peopleIds.has(it.personId))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  main.innerHTML = `
    <div class="back-row"><button class="back-btn" data-act="back">${icon('chevronLeft')} Firms</button></div>
    <div class="detail-head">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
        <h1>${esc(company.name)}</h1>
        <button class="header-btn" data-act="edit" aria-label="Edit">${icon('pencil')}</button>
      </div>
      <p class="sub">${esc(company.location || '')}</p>
      <div class="badges"><span class="badge badge-accent">${esc(TIER_LABELS[company.tier] || '')}</span></div>
    </div>
    <button class="btn btn-secondary btn-block" data-nav="#/firms/${id}/brief" style="margin-top:12px">${icon('doc')} Prep Brief</button>

    <h2 class="section-head">Applications ${apps.length ? `<span class="count">· ${apps.length}</span>` : ''}</h2>
    ${
      apps.length
        ? `<div class="card card-list">${apps
            .map(
              (a) => `
        <button class="row" data-nav="#/app/${a.id}">
          <span class="row-main">
            <span class="row-title">${esc(a.program)}</span>
            <span class="row-sub">${esc(a.role)}${a.deadline ? ` · due ${esc(fmtRel(a.deadline, today))}` : ''}</span>
          </span>
          <span class="badge badge-neutral" style="color:var(--st-${esc(a.stage)})">● ${esc(STAGE_LABELS[a.stage])}</span>
          ${icon('chevronRight', 'row-chevron')}
        </button>`
            )
            .join('<div class="divider"></div>')}</div>`
        : emptyState({ iconName: 'columns', text: 'No applications yet', btnLabel: 'Add Application', btnAction: 'add-app' })
    }

    <h2 class="section-head">People ${people.length ? `<span class="count">· ${people.length}</span>` : ''}</h2>
    ${
      people.length
        ? `<div class="card card-list">${people
            .map((p) => {
              const days = daysSinceContact(p, lastContacts, today);
              const cold = isCold(p, lastContacts, today);
              const has = lastContacts.has(p.id);
              return `
        <button class="row" data-nav="#/people/${p.id}">
          ${avatar(p.name)}
          <span class="row-main">
            <span class="row-title">${esc(p.name)}</span>
            <span class="row-sub">${esc(p.title || ROLE_LABELS[p.roleType] || '')}</span>
          </span>
          <span class="row-meta">
            <span class="big-num ${cold ? 'tone-red' : ''}" style="${cold ? '' : 'color:var(--text-2)'}">${has ? esc(fmtDays(days)) : '—'}</span>
            ${cold ? '<span class="dot dot-red"></span>' : ''}
          </span>
        </button>`;
            })
            .join('<div class="divider"></div>')}</div>`
        : emptyState({ iconName: 'people', text: 'No contacts at this firm yet', hint: 'Applications without a connection get flagged — fix that here.' })
    }

    <h2 class="section-head">Questions ${questions.length ? `<span class="count">· ${questions.length}</span>` : ''}</h2>
    ${
      questions.length
        ? `<div class="card card-list">${questions
            .map(
              (q) => `
        <button class="row" data-nav="#/questions">
          <span class="row-main">
            <span class="row-sub">${esc(ROUND_LABELS[q.round] || '')} · ${esc(QUESTION_TYPE_LABELS[q.type] || '')}</span>
            <span class="row-title" style="white-space:normal">${esc(q.text)}</span>
          </span>
        </button>`
            )
            .join('<div class="divider"></div>')}</div>`
        : emptyState({ iconName: 'question', text: 'No questions logged for this firm', hint: 'Add them from the Questions tab as you hear them.' })
    }

    ${
      recent.length
        ? `<h2 class="section-head">Recent interactions</h2>
      <div class="card card-list">${recent
        .map((it) => {
          const p = personById.get(it.personId);
          return `
        <button class="row" data-nav="#/people/${it.personId}">
          <span class="row-main">
            <span class="row-title">${esc(INTERACTION_LABELS[it.type] || it.type)} — ${esc(p?.name || '')}</span>
            <span class="row-sub">${it.notes ? esc(it.notes) : ''}</span>
          </span>
          <span class="meta-label">${esc(fmtRel(it.date, today))}</span>
        </button>`;
        })
        .join('<div class="divider"></div>')}</div>`
        : ''
    }
    ${company.notes ? `<h2 class="section-head">Notes</h2><div class="card" style="padding:12px 14px"><p class="note-text">${esc(company.notes)}</p></div>` : ''}`;

  main.onclick = async (e) => {
    if (e.target.closest('[data-act="back"]')) {
      if (window.history.length > 1) window.history.back();
      else location.hash = '#/firms';
      return;
    }
    if (e.target.closest('[data-act="edit"]')) return openCompanyForm(company);
    if (e.target.closest('[data-empty-action="add-app"]')) {
      const { openApplicationForm } = await import('./pipeline.js');
      openApplicationForm({ companyId: id });
    }
  };
}

// ---- Prep Brief: same data, one clean scrollable page, large text ----

async function renderBrief(main, id) {
  const data = await db.loadAll();
  const company = data.companies.find((c) => c.id === id);
  if (!company) { location.hash = '#/firms'; return; }
  const today = todayISO();
  const lastContacts = lastContactMap(data.interactions);
  const personById = new Map(data.people.map((p) => [p.id, p]));

  const apps = data.applications.filter((a) => a.companyId === id);
  const people = data.people.filter((p) => p.companyId === id);
  const questions = data.questions.filter((q) => q.companyId === id);
  const peopleIds = new Set(people.map((p) => p.id));
  const recent = data.interactions
    .filter((it) => peopleIds.has(it.personId))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  main.innerHTML = `
    <div class="brief">
      <button class="brief-close" data-act="close" aria-label="Close">✕</button>
      <h1>${esc(company.name)}</h1>
      <p class="brief-sub">${esc(TIER_LABELS[company.tier] || '')}${company.location ? ' · ' + esc(company.location) : ''}</p>
      ${company.notes ? `<p class="b-item">${esc(company.notes)}</p>` : ''}

      ${apps.length ? `<h2>Applications</h2>${apps
        .map(
          (a) => `
        <div class="b-item">
          <div class="b-main">${esc(a.program)} · ${esc(a.role)} — ${esc(STAGE_LABELS[a.stage])}</div>
          <div class="b-sub">${a.deadline ? `Deadline ${esc(fmtShort(a.deadline))} · ${esc(deadlineRel(a.deadline, today))}` : 'No deadline'}${a.matchScore != null ? ` · match ${a.matchScore}` : ''}</div>
          ${a.notes ? `<div class="b-sub">${esc(a.notes)}</div>` : ''}
        </div>`
        )
        .join('')}` : ''}

      ${people.length ? `<h2>People</h2>${people
        .map((p) => {
          const has = lastContacts.has(p.id);
          const days = daysSinceContact(p, lastContacts, today);
          return `
        <div class="b-item">
          <div class="b-main">${esc(p.name)} — ${esc(p.title || ROLE_LABELS[p.roleType] || '')}</div>
          <div class="b-sub">${p.howMet ? `Met: ${esc(p.howMet)} · ` : ''}${has ? `last contact ${days === 0 ? 'today' : days + 'd ago'}` : 'never contacted'}</div>
          ${p.notes ? `<div class="b-sub">${esc(p.notes)}</div>` : ''}
        </div>`;
        })
        .join('')}` : ''}

      ${questions.length ? `<h2>Questions to expect</h2>${questions
        .map(
          (q) => `
        <div class="b-item">
          <div class="b-q">${esc(q.text)}</div>
          <div class="b-sub" style="margin-bottom:2px">${esc(ROUND_LABELS[q.round] || '')} · ${esc(QUESTION_TYPE_LABELS[q.type] || '')}</div>
          ${q.answerOutline ? `<div class="b-a">${esc(q.answerOutline)}</div>` : ''}
        </div>`
        )
        .join('')}` : ''}

      ${recent.length ? `<h2>Recent interactions</h2>${recent
        .map((it) => {
          const p = personById.get(it.personId);
          return `
        <div class="b-item">
          <div class="b-main">${esc(fmtShort(it.date))} — ${esc(INTERACTION_LABELS[it.type] || it.type)}, ${esc(p?.name || '')}</div>
          ${it.notes ? `<div class="b-sub">${esc(it.notes)}</div>` : ''}
        </div>`;
        })
        .join('')}` : ''}
    </div>`;

  main.onclick = (e) => {
    if (e.target.closest('[data-act="close"]')) {
      location.hash = `#/firms/${id}`;
    }
  };
}

// Always-relative phrasing for the brief ("in 9 days" even past a week).
function deadlineRel(iso, today) {
  const d = daysBetween(today, iso);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d > 0) return `in ${d} days`;
  return `${-d} days ago`;
}

// ---- add / edit firm form ----

export function openCompanyForm(company = null) {
  const editing = !!company;
  const today = todayISO();
  const sheet = openSheet({
    title: editing ? 'Edit firm' : 'New firm',
    content: `
      <form data-firm-form>
        ${field('Name', `<input class="input" name="name" required value="${esc(company?.name || '')}" placeholder="PwC" autocomplete="off">`)}
        ${field('Tier', selectHTML('tier', TIERS, company?.tier || 'big4'))}
        ${field('Location', `<input class="input" name="location" value="${esc(company?.location || '')}" placeholder="Miami, FL" autocomplete="off">`)}
        ${field('Notes', `<textarea class="input" name="notes" rows="3" placeholder="Culture notes, office details, who recruits at UM…">${esc(company?.notes || '')}</textarea>`)}
        <button class="btn btn-primary btn-block" type="submit">${editing ? 'Save changes' : 'Add firm'}</button>
        ${editing ? `<button class="btn btn-danger btn-block" type="button" data-act="delete">${icon('trash')} Delete firm</button>` : ''}
      </form>`,
  });

  const form = sheet.body.querySelector('[data-firm-form]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const name = String(f.get('name')).trim();
    if (!name) return;
    const record = {
      ...(editing ? company : { createdAt: today }),
      name,
      tier: String(f.get('tier')),
      location: String(f.get('location')).trim(),
      notes: String(f.get('notes')).trim(),
    };
    if (editing) await db.put('companies', record);
    else await db.add('companies', record);
    sheet.close();
    toast(editing ? 'Firm updated' : `${name} added`);
    refreshApp();
  });

  sheet.body.querySelector('[data-act="delete"]')?.addEventListener('click', async () => {
    sheet.close(true);
    const ok = await confirmSheet({
      title: `Delete ${company.name}?`,
      message: 'Everything tied to this firm goes too: people, their interactions, applications, and questions.',
      confirmLabel: 'Delete firm',
    });
    if (!ok) return;
    const [people, apps, questions, interactions] = await Promise.all([
      db.getAll('people'), db.getAll('applications'), db.getAll('questions'), db.getAll('interactions'),
    ]);
    const pIds = new Set(people.filter((p) => p.companyId === company.id).map((p) => p.id));
    for (const it of interactions.filter((x) => pIds.has(x.personId))) await db.del('interactions', it.id);
    for (const p of people.filter((x) => x.companyId === company.id)) await db.del('people', p.id);
    for (const a of apps.filter((x) => x.companyId === company.id)) await db.del('applications', a.id);
    for (const q of questions.filter((x) => x.companyId === company.id)) await db.del('questions', q.id);
    await db.del('companies', company.id);
    toast('Firm deleted');
    location.hash = '#/firms';
    refreshApp();
  });
}
