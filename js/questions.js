// questions.js — Questions tab (spec §3.5). Filter chips for company, round,
// type. Cards expand the answer outline inline — no page-per-question.

import * as db from './db.js';
import { todayISO } from './derive.js';
import { ROUNDS, ROUND_LABELS, QUESTION_TYPES, QUESTION_TYPE_LABELS } from './constants.js';
import {
  esc, icon, openSheet, confirmSheet, toast, refreshApp, emptyState, field, selectHTML,
} from './ui.js';

const state = { companyId: null, round: null, type: null };
const expanded = new Set(); // which question cards are open

export async function render(main) {
  const { companies, questions } = await db.loadAll();
  const companyById = new Map(companies.map((c) => [c.id, c]));

  let list = [...questions].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (state.companyId) list = list.filter((q) => q.companyId === state.companyId);
  if (state.round) list = list.filter((q) => q.round === state.round);
  if (state.type) list = list.filter((q) => q.type === state.type);

  const companyChips = companies
    .filter((c) => questions.some((q) => q.companyId === c.id))
    .map(
      (c) =>
        `<button class="filter-chip ${state.companyId === c.id ? 'active' : ''}" data-f-co="${c.id}">${esc(c.name)}</button>`
    )
    .join('');
  const roundChips = ROUNDS.map(
    (r) => `<button class="filter-chip ${state.round === r.key ? 'active' : ''}" data-f-round="${r.key}">${esc(r.label)}</button>`
  ).join('');
  const typeChips = QUESTION_TYPES.map(
    (t) => `<button class="filter-chip ${state.type === t.key ? 'active' : ''}" data-f-type="${t.key}">${esc(t.label)}</button>`
  ).join('');

  const cards = list
    .map((q) => {
      const open = expanded.has(q.id);
      return `
      <div class="card" style="padding:13px 14px;margin-bottom:8px">
        <button data-q="${q.id}" style="width:100%;text-align:left">
          <div class="row-sub" style="margin-bottom:3px">
            ${esc(companyById.get(q.companyId)?.name || '')} · ${esc(ROUND_LABELS[q.round] || '')} · ${esc(QUESTION_TYPE_LABELS[q.type] || '')}
          </div>
          <div class="row-title" style="white-space:normal">${esc(q.text)}</div>
        </button>
        ${
          open
            ? `
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--hairline)">
            ${q.answerOutline ? `<p class="note-text">${esc(q.answerOutline)}</p>` : '<p class="row-sub">No answer outline yet.</p>'}
            <button class="btn btn-sm btn-secondary" data-q-edit="${q.id}" style="margin-top:8px">${icon('pencil')} Edit</button>
          </div>`
            : ''
        }
      </div>`;
    })
    .join('');

  main.innerHTML = `
    <header class="screen-header">
      <h1 class="screen-title">Questions</h1>
      <button class="header-btn" data-act="add" aria-label="Add question">${icon('plus')}</button>
    </header>
    ${
      questions.length
        ? `
      <div class="filter-bar">${companyChips}${roundChips}${typeChips}</div>
      ${
        list.length
          ? cards
          : emptyState({ iconName: 'search', text: 'No questions match these filters', hint: 'Try clearing a filter chip above.' })
      }`
        : emptyState({
            iconName: 'question',
            text: 'No questions logged yet',
            hint: 'Every question you hear in an interview is one you’ll hear again.',
            btnLabel: 'Add Question',
            btnAction: 'add-q',
          })
    }`;

  main.onclick = (e) => {
    if (e.target.closest('[data-act="add"], [data-empty-action="add-q"]')) return openQuestionForm();
    const editBtn = e.target.closest('[data-q-edit]');
    if (editBtn) {
      const q = questions.find((x) => x.id === Number(editBtn.dataset.qEdit));
      if (q) openQuestionForm(q);
      return;
    }
    const qBtn = e.target.closest('[data-q]');
    if (qBtn) {
      const id = Number(qBtn.dataset.q);
      expanded.has(id) ? expanded.delete(id) : expanded.add(id);
      return render(main);
    }
    const co = e.target.closest('[data-f-co]');
    if (co) {
      const cid = Number(co.dataset.fCo);
      state.companyId = state.companyId === cid ? null : cid;
      return render(main);
    }
    const round = e.target.closest('[data-f-round]');
    if (round) {
      state.round = state.round === round.dataset.fRound ? null : round.dataset.fRound;
      return render(main);
    }
    const type = e.target.closest('[data-f-type]');
    if (type) {
      state.type = state.type === type.dataset.fType ? null : type.dataset.fType;
      return render(main);
    }
  };
}

// The "+" on this tab opens the add-question sheet (spec §3.5).
export async function openQuestionForm(question = null) {
  const companies = await db.getAll('companies');
  const editing = !!question;
  if (!companies.length) {
    toast('Add a firm first', 'warning');
    return;
  }

  const sheet = openSheet({
    title: editing ? 'Edit question' : 'New question',
    content: `
      <form data-q-form>
        ${field('Firm', selectHTML('companyId', companies.map((c) => ({ key: c.id, label: c.name })), question?.companyId ?? companies[0].id))}
        <div class="form-grid-2">
          ${field('Round', selectHTML('round', ROUNDS, question?.round || 'firstRound'))}
          ${field('Type', selectHTML('type', QUESTION_TYPES, question?.type || 'behavioral'))}
        </div>
        ${field('Question', `<textarea class="input" name="text" rows="2" required placeholder="Tell me about a time you…">${esc(question?.text || '')}</textarea>`)}
        ${field('Answer outline', `<textarea class="input" name="answerOutline" rows="4" placeholder="Bullet points of your best answer…">${esc(question?.answerOutline || '')}</textarea>`)}
        <button class="btn btn-primary btn-block" type="submit">${editing ? 'Save changes' : 'Add question'}</button>
        ${editing ? `<button class="btn btn-danger btn-block" type="button" data-act="delete">${icon('trash')} Delete question</button>` : ''}
      </form>`,
  });

  const form = sheet.body.querySelector('[data-q-form]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const text = String(f.get('text')).trim();
    if (!text) return;
    const record = {
      ...(editing ? question : { createdAt: todayISO() }),
      companyId: Number(f.get('companyId')),
      round: String(f.get('round')),
      type: String(f.get('type')),
      text,
      answerOutline: String(f.get('answerOutline')).trim(),
    };
    if (editing) await db.put('questions', record);
    else await db.add('questions', record);
    sheet.close();
    toast(editing ? 'Question updated' : 'Question added');
    refreshApp();
  });

  sheet.body.querySelector('[data-act="delete"]')?.addEventListener('click', async () => {
    sheet.close(true);
    if (await confirmSheet({ title: 'Delete question?', message: 'It will be removed from this firm’s prep brief too.', confirmLabel: 'Delete' })) {
      await db.del('questions', question.id);
      toast('Question deleted');
      refreshApp();
    }
  });
}
