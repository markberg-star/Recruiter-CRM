// quicklog.js — the FAB → person → type → save flow (spec §3.7).
// One sheet that morphs through two steps. Everything pre-filled.

import * as db from './db.js';
import { todayISO, addDays, lastContactMap, daysSinceContact } from './derive.js';
import { INTERACTION_TYPES } from './constants.js';
import { openSheet, toast, esc, icon, avatar, refreshApp, field, fmtDays } from './ui.js';
import { openPersonForm } from './people.js';

export async function openQuickLog({ personId = null } = {}) {
  const [people, companies, interactions] = await Promise.all([
    db.getAll('people'),
    db.getAll('companies'),
    db.getAll('interactions'),
  ]);
  const companyName = (id) => companies.find((c) => c.id === id)?.name || '';

  if (!people.length) {
    const sheet = openSheet({
      title: 'Log interaction',
      content: `
        <p class="confirm-msg">Add your first contact, then logging takes three taps.</p>
        <button class="btn btn-primary btn-block" data-act="add-person">${icon('plus')} Add Person</button>`,
    });
    sheet.body.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="add-person"]')) {
        sheet.close(true);
        openPersonForm();
      }
    });
    return;
  }

  const sheet = openSheet({ title: 'Log interaction' });
  const today = todayISO();
  const lastContacts = lastContactMap(interactions);

  // flow state
  let currentPerson = null;
  let selectedType = null;
  let saving = false;
  const personLocked = personId != null;

  // ---- step 1: pick a person (recent-contacts grid + search) ----
  function renderPersonStep() {
    currentPerson = null;
    selectedType = null;
    sheet.setTitle('Who did you talk to?');
    // 6 most recently contacted people as big buttons
    const recent = [...people]
      .sort((a, b) => {
        const la = lastContacts.get(a.id) || a.createdAt;
        const lb = lastContacts.get(b.id) || b.createdAt;
        return lb.localeCompare(la);
      })
      .slice(0, 6);

    sheet.body.innerHTML = `
      <div class="ql-grid">
        ${recent
          .map(
            (p) => `
          <button class="ql-person" data-person="${p.id}">
            ${avatar(p.name)}
            <span class="nm">${esc(p.name)}</span>
            <span class="co">${esc(companyName(p.companyId))}</span>
          </button>`
          )
          .join('')}
      </div>
      <input class="input" type="search" placeholder="Search people…" data-ql-search autocomplete="off">
      <div class="ql-search-list" data-ql-results></div>`;

    const search = sheet.body.querySelector('[data-ql-search]');
    const results = sheet.body.querySelector('[data-ql-results]');
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      if (!q) { results.innerHTML = ''; return; }
      const matches = people
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            companyName(p.companyId).toLowerCase().includes(q)
        )
        .slice(0, 8);
      results.innerHTML = matches.length
        ? matches
            .map(
              (p) => `
          <button class="ql-search-item" data-person="${p.id}">
            ${avatar(p.name)}
            <span class="row-main">
              <span class="row-title">${esc(p.name)}</span>
              <span class="row-sub">${esc(companyName(p.companyId))}${p.title ? ' · ' + esc(p.title) : ''}</span>
            </span>
          </button>`
            )
            .join('')
        : `<p class="kb-empty">No one matches “${esc(q)}”</p>`;
    });
  }

  // ---- step 2: type icons + optional notes, date pre-filled today ----
  function renderTypeStep(person) {
    currentPerson = person;
    selectedType = null;
    sheet.setTitle('Log interaction');
    const days = daysSinceContact(person, lastContacts, today);

    sheet.body.innerHTML = `
      <div class="ql-context">
        ${avatar(person.name)}
        <span>
          <span class="nm">${esc(person.name)}</span><br>
          <span class="sub">${esc(companyName(person.companyId))} · last contact ${
            lastContacts.has(person.id) ? esc(fmtDays(days)) + ' ago' : 'never'
          }</span>
        </span>
        ${personLocked ? '' : '<button class="ql-back" data-act="back">Change</button>'}
      </div>
      <div class="type-row">
        ${INTERACTION_TYPES.map(
          (t) => `
          <button class="type-opt" data-type="${t.key}">
            ${icon(t.icon)}<span>${esc(t.label)}</span>
          </button>`
        ).join('')}
      </div>
      ${field('Date', `<input class="input" type="date" name="date" value="${today}">`)}
      ${field('Notes (optional)', `<textarea class="input" name="notes" rows="3" placeholder="What did you talk about?"></textarea>`)}
      <button class="btn btn-primary btn-block" data-act="save" disabled>Save</button>`;
  }

  async function save() {
    if (!currentPerson || !selectedType || saving) return;
    saving = true;
    const date = sheet.body.querySelector('[name="date"]').value || today;
    const notes = sheet.body.querySelector('[name="notes"]').value.trim();
    // Interviews auto-create a thank-you follow-up due +24h (spec §3.7) —
    // that IS the thank-you tracker, no separate UI.
    const isInterview = selectedType === 'interview';
    await db.add('interactions', {
      personId: currentPerson.id,
      applicationId: null,
      date,
      type: selectedType,
      notes,
      followUpBy: isInterview ? addDays(date, 1) : null,
      followUpDone: false,
    });
    sheet.close();
    toast(isInterview ? 'Thank-you follow-up created for tomorrow' : 'Interaction logged');
    refreshApp();
  }

  // single delegated handler for the whole flow — steps swap markup only
  sheet.body.addEventListener('click', (e) => {
    const personBtn = e.target.closest('[data-person]');
    if (personBtn && !currentPerson) {
      const person = people.find((p) => p.id === Number(personBtn.dataset.person));
      if (person) renderTypeStep(person);
      return;
    }
    if (e.target.closest('[data-act="back"]')) { renderPersonStep(); return; }

    const typeBtn = e.target.closest('[data-type]');
    if (typeBtn && currentPerson) {
      selectedType = typeBtn.dataset.type;
      sheet.body
        .querySelectorAll('.type-opt')
        .forEach((b) => b.classList.toggle('selected', b === typeBtn));
      sheet.body.querySelector('[data-act="save"]').disabled = false;
      return;
    }
    if (e.target.closest('[data-act="save"]')) save();
  });

  const preselected = personLocked ? people.find((p) => p.id === personId) : null;
  if (preselected) renderTypeStep(preselected);
  else renderPersonStep();
}
