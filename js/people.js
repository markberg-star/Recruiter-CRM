// people.js — People tab (spec §3.4): list sorted by last contact with a
// "Cold first" toggle, firm/role filter chips, person page, add/edit form.

import * as db from './db.js';
import { todayISO, lastContactMap, daysSinceContact, isCold } from './derive.js';
import { ROLE_TYPES, ROLE_LABELS, TIERS, STAGE_LABELS, INTERACTION_LABELS, INTERACTION_ICONS } from './constants.js';
import {
  esc, icon, avatar, fmtRel, fmtDays, openSheet, confirmSheet, toast, refreshApp,
  emptyState, field, selectHTML, chips,
} from './ui.js';
import { openQuickLog } from './quicklog.js';

// filter state survives tab switches within a session
const state = { companyId: null, roleType: null, coldFirst: false };

export async function render(main, id) {
  if (id) return renderDetail(main, Number(id));
  return renderList(main);
}

async function renderList(main) {
  const { companies, people, interactions } = await db.loadAll();
  const today = todayISO();
  const lastContacts = lastContactMap(interactions);
  const companyById = new Map(companies.map((c) => [c.id, c]));

  let list = people.map((p) => ({
    p,
    days: daysSinceContact(p, lastContacts, today),
    cold: isCold(p, lastContacts, today),
    hasContact: lastContacts.has(p.id),
  }));

  if (state.companyId) list = list.filter((x) => x.p.companyId === state.companyId);
  if (state.roleType) list = list.filter((x) => x.p.roleType === state.roleType);
  // freshest on top by default; "Cold first" surfaces the stalest
  list.sort((a, b) => (state.coldFirst ? b.days - a.days : a.days - b.days));

  const firmChips = companies
    .filter((c) => people.some((p) => p.companyId === c.id))
    .map(
      (c) =>
        `<button class="filter-chip ${state.companyId === c.id ? 'active' : ''}" data-filter-co="${c.id}">${esc(c.name)}</button>`
    )
    .join('');
  const roleChips = ROLE_TYPES.map(
    (r) =>
      `<button class="filter-chip ${state.roleType === r.key ? 'active' : ''}" data-filter-role="${r.key}">${esc(r.label)}</button>`
  ).join('');

  const rows = list
    .map(
      ({ p, days, cold, hasContact }) => `
    <button class="row" data-nav="#/people/${p.id}">
      ${avatar(p.name)}
      <span class="row-main">
        <span class="row-title">${esc(p.name)}</span>
        <span class="row-sub">${esc(companyById.get(p.companyId)?.name || 'No firm')} · ${esc(ROLE_LABELS[p.roleType] || '')}</span>
      </span>
      <span class="row-meta">
        <span class="big-num ${cold ? 'tone-red' : ''}" style="${cold ? '' : 'color:var(--text-2)'}">${hasContact ? esc(fmtDays(days)) : '—'}</span>
        <span class="meta-label">${hasContact ? 'since contact' : 'no contact yet'}</span>
      </span>
      ${cold ? '<span class="dot dot-red"></span>' : ''}
      ${icon('chevronRight', 'row-chevron')}
    </button>`
    )
    .join('<div class="divider"></div>');

  main.innerHTML = `
    <header class="screen-header">
      <h1 class="screen-title">People</h1>
      <button class="header-btn" data-act="add" aria-label="Add person">${icon('plus')}</button>
    </header>
    ${
      people.length
        ? `
      <div class="filter-bar">
        <button class="filter-chip ${state.coldFirst ? 'active' : ''}" data-act="cold-toggle">${state.coldFirst ? '❄ Cold first' : 'Cold first'}</button>
        ${roleChips}${firmChips}
      </div>
      ${
        list.length
          ? `<div class="card card-list">${rows}</div>`
          : emptyState({ iconName: 'search', text: 'Nobody matches these filters', hint: 'Try clearing a filter chip above.' })
      }`
        : emptyState({
            iconName: 'people',
            text: 'No contacts yet',
            hint: 'Recruiters, alumni, partners — everyone you meet goes here.',
            btnLabel: 'Add Person',
            btnAction: 'add-person',
          })
    }`;

  // onclick assignment (not addEventListener) so re-renders replace the handler
  main.onclick = (e) => {
    if (e.target.closest('[data-act="add"], [data-empty-action="add-person"]')) return openPersonForm();
    if (e.target.closest('[data-act="cold-toggle"]')) {
      state.coldFirst = !state.coldFirst;
      return renderList(main);
    }
    const co = e.target.closest('[data-filter-co]');
    if (co) {
      const cid = Number(co.dataset.filterCo);
      state.companyId = state.companyId === cid ? null : cid;
      return renderList(main);
    }
    const role = e.target.closest('[data-filter-role]');
    if (role) {
      state.roleType = state.roleType === role.dataset.filterRole ? null : role.dataset.filterRole;
      return renderList(main);
    }
  };
}

async function renderDetail(main, id) {
  const data = await db.loadAll();
  const person = data.people.find((p) => p.id === id);
  if (!person) {
    location.hash = '#/people';
    return;
  }
  const today = todayISO();
  const company = data.companies.find((c) => c.id === person.companyId);
  const lastContacts = lastContactMap(data.interactions);
  const cold = isCold(person, lastContacts, today);
  const days = daysSinceContact(person, lastContacts, today);
  const hasContact = lastContacts.has(person.id);

  const linkedApps = data.applications.filter((a) => (a.linkedPeopleIds || []).includes(id));
  const timeline = data.interactions
    .filter((it) => it.personId === id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const contactRows = [
    person.email && `<a class="contact-row" href="mailto:${esc(person.email)}">${icon('mail')}${esc(person.email)}</a>`,
    person.phone && `<a class="contact-row" href="tel:${esc(person.phone)}">${icon('phone')}${esc(person.phone)}</a>`,
    person.linkedin &&
      `<a class="contact-row" href="https://${esc(person.linkedin.replace(/^https?:\/\//, ''))}" target="_blank" rel="noopener">${icon('linkedin')}${esc(person.linkedin.replace(/^https?:\/\//, ''))}</a>`,
  ].filter(Boolean);

  main.innerHTML = `
    <div class="back-row"><button class="back-btn" data-act="back">${icon('chevronLeft')} People</button></div>
    <div class="detail-head" style="display:flex;gap:14px;align-items:center">
      ${avatar(person.name, 'lg')}
      <div style="flex:1;min-width:0">
        <h1>${esc(person.name)}</h1>
        <p class="sub">${esc(person.title || '')}</p>
        ${company ? `<a class="sub" href="#/firms/${company.id}" style="color:var(--accent)">${esc(company.name)}</a>` : ''}
      </div>
      <button class="header-btn" data-act="edit" aria-label="Edit">${icon('pencil')}</button>
    </div>
    <div class="badges" style="display:flex;gap:6px;margin:10px 0 4px;flex-wrap:wrap">
      <span class="badge badge-neutral">${esc(ROLE_LABELS[person.roleType] || '')}</span>
      ${
        hasContact
          ? cold
            ? `<span class="badge badge-red">${icon('snowflake')} ${days}d since contact</span>`
            : `<span class="badge badge-green">last contact ${esc(fmtDays(days))}${days > 0 ? ' ago' : ''}</span>`
          : '<span class="badge badge-amber">never contacted</span>'
      }
      ${person.nextFollowUpDate ? `<span class="badge badge-accent">follow-up ${esc(fmtRel(person.nextFollowUpDate, today))}</span>` : ''}
    </div>
    ${person.howMet ? `<p class="row-sub" style="margin-top:6px">Met: ${esc(person.howMet)}</p>` : ''}
    <button class="btn btn-primary btn-block" data-act="log" style="margin-top:14px">${icon('plus')} Log Interaction</button>

    ${contactRows.length ? `<h2 class="section-head">Contact</h2><div class="card" style="padding:6px 14px">${contactRows.join('')}</div>` : ''}

    ${
      linkedApps.length
        ? `<h2 class="section-head">Linked applications</h2>
      <div class="card card-list">
        ${linkedApps
          .map(
            (a) => `
          <button class="row" data-nav="#/app/${a.id}">
            <span class="row-main">
              <span class="row-title">${esc(a.program)}</span>
              <span class="row-sub">${esc(a.role)}</span>
            </span>
            <span class="badge badge-neutral" style="color:var(--st-${esc(a.stage)})">${esc(STAGE_LABELS[a.stage])}</span>
            ${icon('chevronRight', 'row-chevron')}
          </button>`
          )
          .join('<div class="divider"></div>')}
      </div>`
        : ''
    }

    <h2 class="section-head">History ${timeline.length ? `<span class="count">· ${timeline.length}</span>` : ''}</h2>
    ${
      timeline.length
        ? `<div class="card card-list">
        ${timeline
          .map(
            (it) => `
          <button class="row" data-interaction="${it.id}">
            <span class="empty-icon" style="width:38px;height:38px;border-radius:12px">${icon(INTERACTION_ICONS[it.type] || 'dots')}</span>
            <span class="row-main">
              <span class="row-title">${esc(INTERACTION_LABELS[it.type] || it.type)}</span>
              <span class="row-sub">${it.notes ? esc(it.notes) : '<i>no notes</i>'}</span>
            </span>
            <span class="row-meta">
              <span class="meta-label">${esc(fmtRel(it.date, today))}</span>
              ${it.followUpBy && !it.followUpDone ? `<span class="dot ${it.followUpBy < today ? 'dot-red' : 'dot-amber'}"></span>` : ''}
            </span>
          </button>`
          )
          .join('<div class="divider"></div>')}
      </div>`
        : emptyState({
            iconName: 'coffee',
            text: 'No interactions logged yet',
            hint: 'Coffee chats, emails, career fairs — log everything.',
            btnLabel: 'Log Interaction',
            btnAction: 'log',
          })
    }
    ${person.notes ? `<h2 class="section-head">Notes</h2><div class="card" style="padding:12px 14px"><p class="note-text">${esc(person.notes)}</p></div>` : ''}`;

  main.onclick = (e) => {
    if (e.target.closest('[data-act="back"]')) {
      if (window.history.length > 1) window.history.back();
      else location.hash = '#/people';
      return;
    }
    if (e.target.closest('[data-act="edit"]')) return openPersonForm(person);
    if (e.target.closest('[data-act="log"], [data-empty-action="log"]')) return openQuickLog({ personId: id });
    const itBtn = e.target.closest('[data-interaction]');
    if (itBtn) openInteractionSheet(Number(itBtn.dataset.interaction));
  };
}

// Interaction detail sheet: full notes, follow-up controls, delete.
async function openInteractionSheet(id) {
  const it = await db.get('interactions', id);
  if (!it) return;
  const today = todayISO();
  const pendingFu = it.followUpBy && !it.followUpDone;

  const sheet = openSheet({
    title: `${INTERACTION_LABELS[it.type] || it.type} · ${fmtRel(it.date, today)}`,
    content: `
      ${it.notes ? `<p class="note-text" style="margin-bottom:12px">${esc(it.notes)}</p>` : '<p class="row-sub" style="margin-bottom:12px">No notes.</p>'}
      ${
        it.followUpBy
          ? `<p class="row-sub" style="margin-bottom:12px">Follow-up ${it.followUpDone ? '<span class="badge badge-green">done</span>' : `due ${esc(fmtRel(it.followUpBy, today))} ${it.followUpBy < today ? '<span class="badge badge-red">overdue</span>' : ''}`}</p>`
          : ''
      }
      ${pendingFu ? `<button class="btn btn-primary btn-block" data-act="fu-done">${icon('check')} Mark follow-up done</button>` : ''}
      <button class="btn btn-danger btn-block" data-act="delete">${icon('trash')} Delete interaction</button>`,
  });
  sheet.body.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'fu-done') {
      it.followUpDone = true;
      await db.put('interactions', it);
      sheet.close();
      toast('Follow-up completed');
      refreshApp();
    } else if (act === 'delete') {
      sheet.close(true);
      if (await confirmSheet({ title: 'Delete interaction?', message: 'This removes it from history and any follow-up tied to it.', confirmLabel: 'Delete' })) {
        await db.del('interactions', id);
        toast('Interaction deleted');
        refreshApp();
      }
    }
  });
}

// ---- add / edit person form (shared with quick-log empty state) ----

export async function openPersonForm(person = null) {
  const companies = await db.getAll('companies');
  const editing = !!person;
  const today = todayISO();

  const companyOptions = [
    ...companies.map((c) => ({ key: c.id, label: c.name })),
    { key: '__new', label: '＋ New firm…' },
  ];

  const sheet = openSheet({
    title: editing ? 'Edit person' : 'New person',
    content: `
      <form data-person-form>
        ${field('Name', `<input class="input" name="name" required value="${esc(person?.name || '')}" placeholder="Sarah Chen" autocomplete="off">`)}
        ${field('Firm', selectHTML('companyId', companyOptions, person?.companyId ?? companies[0]?.id ?? '__new'))}
        <div data-new-firm class="hidden">
          ${field('New firm name', `<input class="input" name="newFirmName" placeholder="PwC" autocomplete="off">`)}
          ${field('Tier', selectHTML('newFirmTier', TIERS, 'big4'))}
        </div>
        ${field('Title', `<input class="input" name="title" value="${esc(person?.title || '')}" placeholder="Campus Recruiter" autocomplete="off">`)}
        ${field('Role type', selectHTML('roleType', ROLE_TYPES, person?.roleType || 'recruiter'))}
        ${field('How we met', `<input class="input" name="howMet" value="${esc(person?.howMet || '')}" placeholder="Career fair, Feb 2026" autocomplete="off">`)}
        <div class="form-grid-2">
          ${field('Email', `<input class="input" type="email" name="email" value="${esc(person?.email || '')}" autocomplete="off">`)}
          ${field('Phone', `<input class="input" type="tel" name="phone" value="${esc(person?.phone || '')}" autocomplete="off">`)}
        </div>
        ${field('LinkedIn', `<input class="input" name="linkedin" value="${esc(person?.linkedin || '')}" placeholder="linkedin.com/in/…" autocomplete="off">`)}
        ${field('Next follow-up (optional)', `<input class="input" type="date" name="nextFollowUpDate" value="${esc(person?.nextFollowUpDate || '')}">`)}
        ${field('Notes', `<textarea class="input" name="notes" rows="3">${esc(person?.notes || '')}</textarea>`)}
        <button class="btn btn-primary btn-block" type="submit">${editing ? 'Save changes' : 'Add person'}</button>
        ${editing ? `<button class="btn btn-danger btn-block" type="button" data-act="delete">${icon('trash')} Delete person</button>` : ''}
      </form>`,
  });

  const form = sheet.body.querySelector('[data-person-form]');
  const newFirmBox = form.querySelector('[data-new-firm]');
  const companySelect = form.querySelector('[name="companyId"]');
  const syncNewFirm = () => newFirmBox.classList.toggle('hidden', companySelect.value !== '__new');
  companySelect.addEventListener('change', syncNewFirm);
  syncNewFirm();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const name = String(f.get('name')).trim();
    if (!name) return;

    let companyId = companySelect.value === '__new' ? null : Number(companySelect.value);
    if (companySelect.value === '__new') {
      const firmName = String(f.get('newFirmName')).trim();
      if (!firmName) { form.querySelector('[name="newFirmName"]').focus(); return; }
      companyId = await db.add('companies', {
        name: firmName, tier: String(f.get('newFirmTier')), location: '', notes: '', createdAt: today,
      });
    }

    const record = {
      ...(editing ? person : { createdAt: today }),
      companyId,
      name,
      title: String(f.get('title')).trim(),
      roleType: String(f.get('roleType')),
      howMet: String(f.get('howMet')).trim(),
      email: String(f.get('email')).trim(),
      phone: String(f.get('phone')).trim(),
      linkedin: String(f.get('linkedin')).trim(),
      nextFollowUpDate: String(f.get('nextFollowUpDate')),
      notes: String(f.get('notes')).trim(),
    };
    if (editing) await db.put('people', record);
    else await db.add('people', record);
    sheet.close();
    toast(editing ? 'Person updated' : `${name} added`);
    refreshApp();
  });

  sheet.body.querySelector('[data-act="delete"]')?.addEventListener('click', async () => {
    sheet.close(true);
    const ok = await confirmSheet({
      title: `Delete ${person.name}?`,
      message: 'Their interaction history goes too, and they’ll be unlinked from any applications.',
      confirmLabel: 'Delete person',
    });
    if (!ok) return;
    const interactions = await db.getAll('interactions');
    for (const it of interactions.filter((x) => x.personId === person.id)) {
      await db.del('interactions', it.id);
    }
    const apps = await db.getAll('applications');
    for (const a of apps) {
      if ((a.linkedPeopleIds || []).includes(person.id)) {
        a.linkedPeopleIds = a.linkedPeopleIds.filter((pid) => pid !== person.id);
        await db.put('applications', a);
      }
    }
    await db.del('people', person.id);
    toast('Person deleted');
    location.hash = '#/people';
    refreshApp();
  });
}
