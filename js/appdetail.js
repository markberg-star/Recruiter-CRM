// appdetail.js — application detail (spec §3.6): Status · Match · Notes tabs.
// Match tab runs the client-side keyword rating from match.js.

import * as db from './db.js';
import { todayISO, needsReferral, isTerminal, daysBetween } from './derive.js';
import { ALL_STAGES, TERMINAL_STAGES, STAGE_LABELS } from './constants.js';
import {
  esc, icon, avatar, fmtRel, fmtShort, scoreRing, chips, openSheet, toast,
  refreshApp, field,
} from './ui.js';
import { computeMatch } from './match.js';
import { setStage, openApplicationForm } from './pipeline.js';

// remember the active tab per application while the app is open
const tabState = new Map();

export async function render(main, id) {
  const appId = Number(id);
  const data = await db.loadAll();
  const app = data.applications.find((a) => a.id === appId);
  if (!app) { location.hash = '#/pipeline'; return; }
  const company = data.companies.find((c) => c.id === app.companyId);
  const today = todayISO();
  const tab = tabState.get(appId) || 'status';

  const dl = app.deadline ? daysBetween(today, app.deadline) : null;

  main.innerHTML = `
    <div class="back-row"><button class="back-btn" data-act="back">${icon('chevronLeft')} Back</button></div>
    <div class="detail-head">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
        <h1>${esc(app.program)}</h1>
        <button class="header-btn" data-act="edit" aria-label="Edit">${icon('pencil')}</button>
      </div>
      <p class="sub">${esc(app.role)}${company ? ` · <a href="#/firms/${company.id}" style="color:var(--accent)">${esc(company.name)}</a>` : ''}</p>
      <div class="badges">
        <span class="badge badge-neutral" style="color:var(--st-${isTerminal(app.stage) && app.stage !== 'offer' ? 'closed' : esc(app.stage)})">● ${esc(STAGE_LABELS[app.stage])}</span>
        ${app.deadline && !isTerminal(app.stage) ? `<span class="badge ${dl != null && dl >= 0 && dl <= 3 ? 'badge-amber' : dl != null && dl < 0 ? 'badge-red' : 'badge-neutral'}">${icon('calendar')} ${esc(fmtRel(app.deadline, today))}</span>` : ''}
        ${needsReferral(app) && !isTerminal(app.stage) ? `<span class="badge badge-amber">${icon('warning')} find a connection</span>` : ''}
      </div>
    </div>
    <div class="seg">
      ${['status', 'match', 'notes']
        .map((t) => `<button class="seg-btn ${t === tab ? 'active' : ''}" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`)
        .join('')}
    </div>
    <div data-tab-body></div>`;

  const body = main.querySelector('[data-tab-body]');
  if (tab === 'status') renderStatus(body, app, data);
  else if (tab === 'match') renderMatch(body, app, data);
  else renderNotes(body, app);

  main.onclick = (e) => {
    if (e.target.closest('[data-act="back"]')) {
      if (window.history.length > 1) window.history.back();
      else location.hash = '#/pipeline';
      return;
    }
    if (e.target.closest('[data-act="edit"]')) return openApplicationForm({ app });
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      tabState.set(appId, tabBtn.dataset.tab);
      render(main, appId);
    }
  };
}

// ---- Status tab: stage picker, linked people, history timeline ----

function renderStatus(body, app, data) {
  const today = todayISO();
  const linked = (app.linkedPeopleIds || [])
    .map((pid) => data.people.find((p) => p.id === pid))
    .filter(Boolean);
  const companyPeople = data.people.filter(
    (p) => p.companyId === app.companyId && !(app.linkedPeopleIds || []).includes(p.id)
  );
  const history = [...(app.stageHistory || [])].reverse();

  body.innerHTML = `
    <h2 class="section-head" style="margin-top:4px">Stage</h2>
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

    <h2 class="section-head">Linked people ${linked.length ? `<span class="count">· ${linked.length}</span>` : ''}</h2>
    ${
      linked.length
        ? `<div class="card card-list">${linked
            .map(
              (p) => `
        <div class="row">
          ${avatar(p.name)}
          <button class="row-main" data-nav="#/people/${p.id}" style="text-align:left">
            <span class="row-title">${esc(p.name)}</span>
            <span class="row-sub">${esc(p.title || '')}</span>
          </button>
          <button class="kw-del" data-unlink="${p.id}" aria-label="Unlink">✕</button>
        </div>`
            )
            .join('<div class="divider"></div>')}</div>`
        : `<p class="row-sub" style="padding:2px 2px 6px">No one linked yet — a referral makes every application stronger.</p>`
    }
    ${
      companyPeople.length
        ? `<div class="chip-row" style="margin-top:8px">${companyPeople
            .map((p) => `<button class="filter-chip" data-link="${p.id}">＋ ${esc(p.name)}</button>`)
            .join('')}</div>`
        : ''
    }

    ${
      history.length
        ? `<h2 class="section-head">Stage history</h2>
      <div class="card" style="padding:14px 16px 4px">
        <div class="timeline">
          ${history
            .map(
              (h) => `
            <div class="tl-item" style="--stage-c:var(--st-${TERMINAL_STAGES.includes(h.stage) && h.stage !== 'offer' ? 'closed' : esc(h.stage)})">
              <div class="tl-rail"><div class="tl-dot"></div><div class="tl-line"></div></div>
              <div class="tl-body">
                <div class="tl-stage">${esc(STAGE_LABELS[h.stage] || h.stage)}</div>
                <div class="tl-date">${esc(fmtShort(h.date))} · ${esc(fmtRel(h.date, today))}</div>
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>`
        : ''
    }`;

  body.onclick = async (e) => {
    const stageBtn = e.target.closest('[data-stage]');
    if (stageBtn) {
      const stage = stageBtn.dataset.stage;
      if (stage !== app.stage) {
        await setStage(app, stage);
        toast(`Moved to ${STAGE_LABELS[stage]}`);
        refreshApp();
      }
      return;
    }
    const link = e.target.closest('[data-link]');
    if (link) {
      app.linkedPeopleIds = [...(app.linkedPeopleIds || []), Number(link.dataset.link)];
      await db.put('applications', app);
      refreshApp();
      return;
    }
    const unlink = e.target.closest('[data-unlink]');
    if (unlink) {
      app.linkedPeopleIds = (app.linkedPeopleIds || []).filter((pid) => pid !== Number(unlink.dataset.unlink));
      await db.put('applications', app);
      refreshApp();
    }
  };
}

// ---- Match tab: paste JD → score ring, hits, gaps. Re-run after edits. ----

function renderMatch(body, app, data) {
  const keywords = data.resumeProfile?.keywords || [];
  const hasResult = app.matchScore != null;

  body.innerHTML = `
    ${
      hasResult
        ? `
      <div class="match-result">
        ${scoreRing(app.matchScore, 104)}
        <div class="match-side">
          <div class="lbl">Hits — lead with these</div>
          <div data-hits></div>
          <div class="lbl">Gaps — the action list</div>
          ${app.matchGaps?.length ? chips(app.matchGaps, 'chip-amber') : '<p class="row-sub">No gaps detected</p>'}
        </div>
      </div>`
        : ''
    }
    ${field(
      hasResult ? 'Job description (saved)' : 'Paste the job description',
      `<textarea class="input" name="jd" rows="7" placeholder="Paste the full JD here…">${esc(app.jdText || '')}</textarea>`
    )}
    <button class="btn btn-primary btn-block" data-act="run">${icon('sparkle')} ${hasResult ? 'Re-run match' : 'Rate match'}</button>
    <p class="meta-label" style="margin-top:10px;text-align:center">Scored locally against your resume keywords — edit them in Settings.</p>`;

  // hits aren't stored (recomputable from jdText), so compute for display
  if (hasResult && app.jdText) {
    const { hits } = computeMatch(app.jdText, keywords);
    body.querySelector('[data-hits]').innerHTML = hits.length
      ? chips(hits, 'chip-green')
      : '<p class="row-sub">None of your keywords appear</p>';
  }

  body.onclick = async (e) => {
    if (!e.target.closest('[data-act="run"]')) return;
    const jd = body.querySelector('[name="jd"]').value.trim();
    if (!jd) { toast('Paste a job description first', 'warning'); return; }
    const result = computeMatch(jd, keywords);
    if (!result.foundAnything) {
      toast('No known terms found in that text', 'warning');
      return;
    }
    // store score, gaps, and raw JD for re-scoring after resume updates
    app.matchScore = result.score;
    app.matchGaps = result.gaps;
    app.jdText = jd;
    await db.put('applications', app);
    toast(`Match rated ${result.score}`);
    refreshApp();
  };
}

// ---- Notes tab ----

function renderNotes(body, app) {
  body.innerHTML = `
    ${field('Notes', `<textarea class="input" name="notes" rows="9" placeholder="Interview impressions, comp details, next steps…">${esc(app.notes || '')}</textarea>`)}
    <button class="btn btn-primary btn-block" data-act="save-notes">Save notes</button>`;

  body.onclick = async (e) => {
    if (!e.target.closest('[data-act="save-notes"]')) return;
    app.notes = body.querySelector('[name="notes"]').value.trim();
    await db.put('applications', app);
    toast('Notes saved');
  };
}
