// derive.js — every derived value in the app, computed fresh on each load.
// Nothing here is ever stored; stale copies are how data lies to you (spec §1).

import { TERMINAL_STAGES } from './constants.js';

export function todayISO() {
  const d = new Date();
  return localISO(d);
}

export function localISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00'); // noon avoids DST edge cases
  d.setDate(d.getDate() + n);
  return localISO(d);
}

// Whole days from `fromISO` to `toISO`; positive when `toISO` is later.
export function daysBetween(fromISO, toISO) {
  const a = new Date(fromISO + 'T12:00:00');
  const b = new Date(toISO + 'T12:00:00');
  return Math.round((b - a) / 86400000);
}

// Person lastContact = max interaction date for that person (never stored).
// Returns Map<personId, isoDate>; people with zero interactions are absent.
export function lastContactMap(interactions) {
  const map = new Map();
  for (const it of interactions) {
    const cur = map.get(it.personId);
    if (!cur || it.date > cur) map.set(it.personId, it.date);
  }
  return map;
}

// Days since last contact. Falls back to createdAt when the person has no
// interactions yet (so brand-new contacts don't read as infinitely cold).
export function daysSinceContact(person, lastContacts, today = todayISO()) {
  const last = lastContacts.get(person.id) || person.createdAt;
  return daysBetween(last, today);
}

// Going cold: recruiters after 30 days of silence, everyone else after 45.
export function isCold(person, lastContacts, today = todayISO()) {
  const days = daysSinceContact(person, lastContacts, today);
  return days > (person.roleType === 'recruiter' ? 30 : 45);
}

export function coldThreshold(person) {
  return person.roleType === 'recruiter' ? 30 : 45;
}

// Overdue follow-ups: followUpBy strictly before today and not done.
export function overdueFollowUps(interactions, today = todayISO()) {
  return interactions
    .filter((it) => it.followUpBy && !it.followUpDone && it.followUpBy < today)
    .sort((a, b) => a.followUpBy.localeCompare(b.followUpBy));
}

// Follow-ups due today through the next 7 days, not done.
export function upcomingFollowUps(interactions, today = todayISO()) {
  const horizon = addDays(today, 7);
  return interactions
    .filter(
      (it) =>
        it.followUpBy &&
        !it.followUpDone &&
        it.followUpBy >= today &&
        it.followUpBy <= horizon
    )
    .sort((a, b) => a.followUpBy.localeCompare(b.followUpBy));
}

export function isTerminal(stage) {
  return TERMINAL_STAGES.includes(stage);
}

// Open applications with a deadline today through +14 days.
export function upcomingDeadlines(applications, today = todayISO(), days = 14) {
  const horizon = addDays(today, days);
  return applications
    .filter(
      (a) =>
        a.deadline &&
        !isTerminal(a.stage) &&
        a.deadline >= today &&
        a.deadline <= horizon
    )
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}

// Referral badge is derived, never stored (spec §1):
// in motion but nobody linked → "find a connection."
export function needsReferral(app) {
  return app.stage !== 'researching' && (app.linkedPeopleIds || []).length === 0;
}

// People going cold, coldest first.
export function goingColdPeople(people, interactions, today = todayISO()) {
  const lastContacts = lastContactMap(interactions);
  return people
    .filter((p) => isCold(p, lastContacts, today))
    .map((p) => ({ person: p, days: daysSinceContact(p, lastContacts, today) }))
    .sort((a, b) => b.days - a.days);
}

// Pipeline counts for the dashboard footer: active stages only, skipping zeros.
export function pipelineCounts(applications) {
  const counts = {};
  for (const a of applications) counts[a.stage] = (counts[a.stage] || 0) + 1;
  return counts;
}
