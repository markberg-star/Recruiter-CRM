// dashboard.js — Home screen (spec §3.1). Four sections in priority order:
// overdue → deadlines → follow-ups this week → going cold → pipeline counts.
// Every section hides entirely when empty; all-empty shows one zero state.

import * as db from './db.js';
import {
  todayISO, daysBetween, lastContactMap, overdueFollowUps, upcomingFollowUps,
  upcomingDeadlines, goingColdPeople, pipelineCounts,
} from './derive.js';
import { STAGE_LABELS, ACTIVE_STAGES, TERMINAL_STAGES, INTERACTION_LABELS, ROLE_LABELS } from './constants.js';
import {
  esc, icon, avatar, fmtRel, fmtShort, openSheet, toast, refreshApp,
  attachSwipeComplete, emptyState, appDisplayName,
} from './ui.js';
import { openPersonForm } from './people.js';
import { openCompanyForm } from './firms.js';

export async function render(main) {
  const data = await db.loadAll();
  const { companies, people, applications, interactions } = data;
  const today = todayISO();

  const personById = new Map(people.map((p) => [p.id, p]));
  const companyById = new Map(companies.map((c) => [c.id, c]));
  const coName = (p) => companyById.get(p?.companyId)?.name || '';

  // ---- collect follow-up items (interactions + manual person follow-ups) ----
  const mkInteractionItem = (it) => {
    const person = personById.get(it.personId);
    if (!person) return null;
    const isThankYou = it.type === 'interview';
    return {
      kind: 'interaction',
      id: it.id,
      due: it.followUpBy,
      title: isThankYou
        ? `Thank ${person.name} (${coName(person)})`
        : `Follow up with ${person.name} (${coName(person)})`,
      sub: isThankYou
        ? `interview was ${fmtRel(it.date, today)}`
        : `${INTERACTION_LABELS[it.type] || it.type} ${fmtRel(it.date, today)} · due ${fmtRel(it.due ?? it.followUpBy, today)}`,
      person,
      interaction: it,
    };
  };
  const mkPersonItem = (p) => ({
    kind: 'person',
    id: p.id,
    due: p.nextFollowUpDate,
    title: `Follow up with ${p.name} (${coName(p)})`,
    sub: `scheduled ${fmtRel(p.nextFollowUpDate, today)}`,
    person: p,
  });

  const overdue = [
    ...overdueFollowUps(interactions, today).map(mkInteractionItem).filter(Boolean),
    ...people.filter((p) => p.nextFollowUpDate && p.nextFollowUpDate < today).map(mkPersonItem),
  ].sort((a, b) => a.due.localeCompare(b.due));

  const thisWeek = [
    ...upcomingFollowUps(interactions, today).map(mkInteractionItem).filter(Boolean),
    ...people
      .filter((p) => p.nextFollowUpDate && p.nextFollowUpDate >= today && daysBetween(today, p.nextFollowUpDate) <= 7)
      .map(mkPersonItem),
  ].sort((a, b) => a.due.localeCompare(b.due));

  const deadlines = upcomingDeadlines(applications, today);
  const cold = goingColdPeople(people, interactions, today);
  const counts = pipelineCounts(applications);
  const activeCounts = ACTIVE_STAGES.filter((s) => counts[s]);
  const closedCount = TERMINAL_STAGES.reduce((n, s) => n + (counts[s] || 0), 0);

  const followRow = (item) => `
    <div class="row swipe-row" data-fu-kind="${item.kind}" data-fu-id="${item.id}">
      <div class="swipe-inner">
        ${avatar(item.person.name)}
        <span class="row-main">
          <span class="row-title">${esc(item.title)}</span>
          <span class="row-sub">${esc(item.sub)}</span>
        </span>
        <span class="dot ${item.due < today ? 'dot-red' : 'dot-amber'}"></span>
      </div>
    </div>`;

  const sections = [];

  if (overdue.length) {
    sections.push(`
      <h2 class="section-head tone-red">${icon('warning')} Overdue</h2>
      <div class="card card-list">${overdue.map(followRow).join('<div class="divider"></div>')}</div>`);
  }

  if (deadlines.length) {
    sections.push(`
      <h2 class="section-head tone-amber">${icon('calendar')} Deadlines — next 14 days</h2>
      <div class="card card-list">
        ${deadlines
          .map((a) => {
            const days = daysBetween(today, a.deadline);
            const co = companyById.get(a.companyId)?.name || '';
            // don't render "PwC PwC Start" when the program already names the firm
            const title = appDisplayName(co, a.program);
            const isRelative = days <= 7;
            return `
            <button class="row" data-nav="#/app/${a.id}">
              <span class="row-main">
                <span class="row-title">${esc(title)}</span>
                <span class="row-sub">${esc(a.role)}</span>
              </span>
              <span class="row-meta">
                <span class="big-num ${days <= 3 ? 'tone-amber' : ''}">${esc(fmtRel(a.deadline, today))}</span>
                <span class="meta-label">${esc(isRelative ? fmtShort(a.deadline) : `in ${days} days`)}</span>
              </span>
              ${icon('chevronRight', 'row-chevron')}
            </button>`;
          })
          .join('<div class="divider"></div>')}
      </div>`);
  }

  if (thisWeek.length) {
    sections.push(`
      <h2 class="section-head tone-green">${icon('check')} Follow-ups this week</h2>
      <div class="card card-list">${thisWeek.map(followRow).join('<div class="divider"></div>')}</div>`);
  }

  if (cold.length) {
    sections.push(`
      <h2 class="section-head tone-amber">${icon('snowflake')} Going cold</h2>
      <div class="card card-list">
        ${cold
          .map(
            ({ person, days }) => `
          <button class="row" data-nav="#/people/${person.id}">
            ${avatar(person.name)}
            <span class="row-main">
              <span class="row-title">${esc(person.name)}</span>
              <span class="row-sub">${esc(ROLE_LABELS[person.roleType] || '')}, ${esc(coName(person))}</span>
            </span>
            <span class="row-meta">
              <span class="big-num tone-amber">${days}d</span>
              <span class="meta-label">since contact</span>
            </span>
            ${icon('chevronRight', 'row-chevron')}
          </button>`
          )
          .join('<div class="divider"></div>')}
      </div>`);
  }

  if (activeCounts.length || closedCount) {
    sections.push(`
      <h2 class="section-head">${icon('columns')} Pipeline</h2>
      <button class="pipeline-summary" data-nav="#/pipeline" style="width:100%">
        ${activeCounts
          .map(
            (s) => `
          <span class="pip-stat" style="--stage-c:var(--st-${s})">
            <span class="n">${counts[s]}</span>
            <span class="l">${esc(STAGE_LABELS[s])}</span>
          </span>`
          )
          .join('')}
        ${closedCount ? `<span class="pip-stat" style="--stage-c:var(--st-closed)"><span class="n">${closedCount}</span><span class="l">Closed</span></span>` : ''}
      </button>`);
  }

  const hasAnyData = companies.length || people.length || applications.length;
  let body;
  if (sections.length) {
    body = sections.join('');
  } else if (!hasAnyData) {
    // first launch, empty DB — single welcoming zero state
    body = `
      <div class="welcome">
        <div class="welcome-icon">${icon('sparkle')}</div>
        <h2>Welcome to Recruiter HQ</h2>
        <p>Track every firm, contact, and deadline of recruiting season — all on your phone, all offline.</p>
        <button class="btn btn-primary" data-welcome="firm">${icon('building')} Add your first firm</button>
        <button class="btn btn-secondary" data-welcome="person">${icon('people')} Add a contact</button>
      </div>`;
  } else {
    body = emptyState({
      iconName: 'check',
      text: 'All caught up',
      hint: 'No overdue follow-ups, nothing going cold, no deadlines in the next two weeks.',
    });
  }

  main.innerHTML = `
    <header class="screen-header">
      <h1 class="screen-title">Home</h1>
      <button class="header-btn" data-nav="#/settings" aria-label="Settings">${icon('gear')}</button>
    </header>
    ${body}`;

  // wire swipe-to-complete on follow-up rows; tap opens the interaction
  main.querySelectorAll('[data-fu-kind]').forEach((row) => {
    const kind = row.dataset.fuKind;
    const id = Number(row.dataset.fuId);
    attachSwipeComplete(row, async () => {
      await completeFollowUp(kind, id);
      toast('Follow-up completed');
      refreshApp();
    });
    row.addEventListener('click', () => openFollowUpSheet(kind, id, { personById, companyById }));
  });

  main.querySelectorAll('[data-welcome]').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (btn.dataset.welcome === 'firm') openCompanyForm();
      else openPersonForm();
    })
  );
}

async function completeFollowUp(kind, id) {
  if (kind === 'interaction') {
    const it = await db.get('interactions', id);
    if (it) { it.followUpDone = true; await db.put('interactions', it); }
  } else {
    const p = await db.get('people', id);
    if (p) { p.nextFollowUpDate = ''; await db.put('people', p); }
  }
}

// Tap a follow-up row → small sheet with context + actions.
async function openFollowUpSheet(kind, id, { personById, companyById }) {
  const today = todayISO();
  let person, title, sub, notes = '';
  if (kind === 'interaction') {
    const it = await db.get('interactions', id);
    if (!it) return;
    person = personById.get(it.personId);
    title = `${INTERACTION_LABELS[it.type] || it.type} · ${fmtRel(it.date, today)}`;
    sub = `Follow-up due ${fmtRel(it.followUpBy, today)}`;
    notes = it.notes || '';
  } else {
    person = personById.get(id);
    if (!person) return;
    title = 'Scheduled follow-up';
    sub = `Due ${fmtRel(person.nextFollowUpDate, today)}`;
  }
  if (!person) return;
  const co = companyById.get(person.companyId);

  const sheet = openSheet({
    title: person.name,
    content: `
      <p class="row-sub" style="margin-bottom:10px">${esc(co?.name || '')}${person.title ? ' · ' + esc(person.title) : ''}</p>
      <div class="card" style="padding:12px 14px;margin-bottom:14px">
        <div class="row-title">${esc(title)}</div>
        <div class="row-sub">${esc(sub)}</div>
        ${notes ? `<p class="note-text" style="margin-top:8px">${esc(notes)}</p>` : ''}
      </div>
      <button class="btn btn-primary btn-block" data-act="done">${icon('check')} Mark done</button>
      <button class="btn btn-secondary btn-block" data-act="person">View ${esc(person.name.split(' ')[0])}</button>`,
  });
  sheet.body.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'done') {
      await completeFollowUp(kind, id);
      sheet.close();
      toast('Follow-up completed');
      refreshApp();
    } else if (act === 'person') {
      sheet.close(true);
      location.hash = `#/people/${person.id}`;
    }
  });
}
