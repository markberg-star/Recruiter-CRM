// settings.js — spec §3.8: edit resume keywords + download backup.
// Plus "Clear sample data" while seeded records remain.

import * as db from './db.js';
import { todayISO } from './derive.js';
import {
  esc, icon, openSheet, confirmSheet, toast, refreshApp, field, selectHTML,
} from './ui.js';
import { hasSampleData, clearSampleData } from './seed.js';

export async function render(main) {
  const sampleLeft = await hasSampleData();
  const profile = await db.get('resumeProfile', 1);
  const kwCount = profile?.keywords?.length || 0;

  main.innerHTML = `
    <div class="back-row"><button class="back-btn" data-act="back">${icon('chevronLeft')} Home</button></div>
    <header class="screen-header" style="padding-top:0">
      <h1 class="screen-title">Settings</h1>
    </header>
    <div class="card">
      <button class="settings-item" data-act="keywords">
        ${icon('pencil')}
        <span style="flex:1">Resume keywords
          <span class="sub">${kwCount} terms drive the match rating</span>
        </span>
        ${icon('chevronRight', 'row-chevron')}
      </button>
      <button class="settings-item" data-act="backup">
        ${icon('download')}
        <span style="flex:1">Download backup
          <span class="sub">Everything as a single JSON file</span>
        </span>
        ${icon('chevronRight', 'row-chevron')}
      </button>
      ${
        sampleLeft
          ? `
      <button class="settings-item" data-act="clear-sample">
        ${icon('trash')}
        <span style="flex:1;color:var(--red)">Clear sample data
          <span class="sub">Remove the demo firms, people, and applications</span>
        </span>
      </button>`
          : ''
      }
    </div>
    <p class="meta-label" style="text-align:center;margin-top:24px">Recruiter HQ · stored on this device · works offline</p>`;

  main.onclick = async (e) => {
    if (e.target.closest('[data-act="back"]')) {
      location.hash = '#/home';
      return;
    }
    if (e.target.closest('[data-act="keywords"]')) return openKeywordEditor();
    if (e.target.closest('[data-act="backup"]')) return downloadBackup();
    if (e.target.closest('[data-act="clear-sample"]')) {
      const ok = await confirmSheet({
        title: 'Clear sample data?',
        message: 'The demo firms, people, applications, interactions, and questions will be removed. Anything you added yourself stays.',
        confirmLabel: 'Clear sample data',
      });
      if (!ok) return;
      await clearSampleData();
      toast('Sample data cleared');
      refreshApp();
    }
  };
}

// ---- resume keyword editor ----

async function openKeywordEditor() {
  const profile = (await db.get('resumeProfile', 1)) || { id: 1, keywords: [] };

  const sheet = openSheet({ title: 'Resume keywords' });

  function renderList() {
    sheet.body.innerHTML = `
      <p class="row-sub" style="margin-bottom:10px">Weight 2 = core skill, weight 1 = supporting. Aliases count as the same term when scanning a JD.</p>
      <div>
        ${profile.keywords
          .map(
            (kw, i) => `
          <div class="kw-row">
            <button style="flex:1;text-align:left;min-height:44px" data-kw-edit="${i}">
              <div class="kw-term">${esc(kw.term)}</div>
              ${kw.aliases?.length ? `<div class="kw-aliases">${esc(kw.aliases.join(', '))}</div>` : ''}
            </button>
            <button class="kw-weight" data-kw-weight="${i}">×${kw.weight}</button>
            <button class="kw-del" data-kw-del="${i}" aria-label="Remove">${icon('trash')}</button>
          </div>`
          )
          .join('')}
      </div>
      <button class="btn btn-secondary btn-block" data-act="add" style="margin-top:14px">${icon('plus')} Add keyword</button>`;
  }

  async function save() {
    profile.updatedAt = todayISO();
    await db.put('resumeProfile', profile);
  }

  function editKeyword(index) {
    const kw = index != null ? profile.keywords[index] : null;
    sheet.setTitle(kw ? 'Edit keyword' : 'New keyword');
    sheet.body.innerHTML = `
      <form data-kw-form>
        ${field('Term', `<input class="input" name="term" required value="${esc(kw?.term || '')}" placeholder="excel" autocomplete="off">`)}
        ${field('Weight', selectHTML('weight', [{ key: 1, label: '1 — supporting' }, { key: 2, label: '2 — core skill' }], kw?.weight || 1))}
        ${field('Aliases (comma-separated)', `<input class="input" name="aliases" value="${esc((kw?.aliases || []).join(', '))}" placeholder="microsoft excel, vlookup" autocomplete="off">`)}
        <button class="btn btn-primary btn-block" type="submit">${kw ? 'Save' : 'Add'}</button>
        <button class="btn btn-ghost btn-block" type="button" data-act="cancel">Cancel</button>
      </form>`;
    const form = sheet.body.querySelector('[data-kw-form]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const term = String(f.get('term')).trim().toLowerCase();
      if (!term) return;
      const entry = {
        term,
        weight: Number(f.get('weight')),
        aliases: String(f.get('aliases'))
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      };
      if (kw) profile.keywords[index] = entry;
      else profile.keywords.push(entry);
      await save();
      sheet.setTitle('Resume keywords');
      renderList();
    });
  }

  sheet.body.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act="cancel"]')) {
      sheet.setTitle('Resume keywords');
      renderList();
      return;
    }
    if (e.target.closest('[data-act="add"]')) return editKeyword(null);
    const edit = e.target.closest('[data-kw-edit]');
    if (edit) return editKeyword(Number(edit.dataset.kwEdit));
    const wBtn = e.target.closest('[data-kw-weight]');
    if (wBtn) {
      const i = Number(wBtn.dataset.kwWeight);
      profile.keywords[i].weight = profile.keywords[i].weight === 2 ? 1 : 2;
      await save();
      renderList();
      return;
    }
    const delBtn = e.target.closest('[data-kw-del]');
    if (delBtn) {
      profile.keywords.splice(Number(delBtn.dataset.kwDel), 1);
      await save();
      renderList();
    }
  });

  renderList();
}

// ---- backup: dump every store to one JSON blob (spec §3.8) ----

async function downloadBackup() {
  const data = await db.loadAll();
  const payload = {
    app: 'recruiter-hq',
    schema: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `recruiter-hq-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Backup downloaded');
}
