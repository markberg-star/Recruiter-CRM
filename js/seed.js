// seed.js — first-launch setup: default resume profile + realistic sample data.
// Sample records carry `_seed: true` so "Clear sample data" in Settings can
// remove exactly these and nothing the user created.

import * as db from './db.js';
import { defaultResumeProfile } from './match.js';
import { todayISO, addDays } from './derive.js';

export async function ensureSeeded() {
  const profile = await db.get('resumeProfile', 1);
  const today = todayISO();

  if (!profile) {
    await db.put('resumeProfile', defaultResumeProfile(today));
  }

  // Only seed sample data on a truly fresh database.
  const companies = await db.getAll('companies');
  const people = await db.getAll('people');
  if (profile || companies.length || people.length) return;

  const d = (n) => addDays(today, n); // d(-9) = nine days ago

  const [pwcId, deloitteId, eyId] = await db.bulkAdd('companies', [
    { name: 'PwC', tier: 'big4', location: 'Miami, FL', notes: 'Strong UM pipeline. Audit + tax internships via PwC Start.', createdAt: d(-60), _seed: true },
    { name: 'Deloitte', tier: 'big4', location: 'Miami, FL', notes: 'Discovery Internship targets freshmen/sophomores.', createdAt: d(-45), _seed: true },
    { name: 'EY', tier: 'big4', location: 'Fort Lauderdale, FL', notes: 'EY Launch program. Big ALPFA presence on campus.', createdAt: d(-50), _seed: true },
  ]);

  const [sarahId, jordanId, mayaId] = await db.bulkAdd('people', [
    {
      companyId: pwcId, name: 'Sarah Chen', title: 'Campus Recruiter, South Florida',
      roleType: 'recruiter', howMet: 'PwC workshop at Herbert, Feb 2026',
      email: 'sarah.chen@pwc.com', phone: '', linkedin: 'linkedin.com/in/sarahchen',
      nextFollowUpDate: '', notes: 'Owns UM recruiting. Mentioned OA opens in August.',
      createdAt: d(-40), _seed: true,
    },
    {
      companyId: deloitteId, name: 'Jordan Torres', title: 'Audit Senior Associate',
      roleType: 'alum', howMet: 'UM alumni panel, March 2026',
      email: 'jtorres@deloitte.com', phone: '', linkedin: 'linkedin.com/in/jordantorres',
      nextFollowUpDate: '', notes: 'Herbert ’24. Offered to refer me for Discovery.',
      createdAt: d(-35), _seed: true,
    },
    {
      companyId: eyId, name: 'Maya Patel', title: 'Assurance Manager',
      roleType: 'alum', howMet: 'ALPFA networking night',
      email: '', phone: '', linkedin: 'linkedin.com/in/mayapatel',
      nextFollowUpDate: '', notes: 'Super friendly, said to reach out before EY Launch apps open.',
      createdAt: d(-55), _seed: true,
    },
  ]);

  const [, deloitteAppId] = await db.bulkAdd('applications', [
    {
      companyId: pwcId, program: 'PwC Start', role: 'Audit Intern', location: 'Miami, FL',
      deadline: d(9), stage: 'firstRound',
      stageHistory: [
        { stage: 'researching', date: d(-30) },
        { stage: 'applied', date: d(-18) },
        { stage: 'firstRound', date: d(-3) },
      ],
      linkedPeopleIds: [sarahId], matchScore: null, matchGaps: [], jdText: '',
      notes: 'R1 was behavioral + "why PwC". Final round likely office visit.',
      createdAt: d(-30), _seed: true,
    },
    {
      companyId: deloitteId, program: 'Discovery Internship', role: 'Audit & Assurance', location: 'Miami, FL',
      deadline: d(2), stage: 'oa',
      stageHistory: [
        { stage: 'researching', date: d(-25) },
        { stage: 'applied', date: d(-10) },
        { stage: 'oa', date: d(-4) },
      ],
      linkedPeopleIds: [jordanId], matchScore: null, matchGaps: [], jdText: '',
      notes: 'OA is a HireVue-style game assessment. Jordan said be quick but accurate.',
      createdAt: d(-25), _seed: true,
    },
    {
      companyId: eyId, program: 'EY Launch', role: 'Assurance Intern', location: 'Fort Lauderdale, FL',
      deadline: d(11), stage: 'applied',
      stageHistory: [
        { stage: 'researching', date: d(-20) },
        { stage: 'applied', date: d(-6) },
      ],
      linkedPeopleIds: [], matchScore: null, matchGaps: [], jdText: '',
      notes: '',
      createdAt: d(-20), _seed: true,
    },
  ]);

  await db.bulkAdd('interactions', [
    // Sarah: coffee chat 9 days ago, interview 2 days ago → thank-you overdue
    {
      personId: sarahId, applicationId: null, date: d(-9), type: 'coffeeChat',
      notes: 'Talked Miami office culture. She flagged that the OA opens in Aug.',
      followUpBy: null, followUpDone: false, _seed: true,
    },
    {
      personId: sarahId, applicationId: null, date: d(-2), type: 'interview',
      notes: 'R1 for PwC Start. Asked about teamwork + a time I used Excel on a real project.',
      followUpBy: d(-1), followUpDone: false, _seed: true, // auto +24h thank-you, now overdue
    },
    // Jordan: career fair 3 weeks ago, email 5 days ago with follow-up in 3 days
    {
      personId: jordanId, applicationId: deloitteAppId, date: d(-21), type: 'careerFair',
      notes: 'Met at the Herbert career fair. Took my resume for Discovery.',
      followUpBy: null, followUpDone: false, _seed: true,
    },
    {
      personId: jordanId, applicationId: deloitteAppId, date: d(-5), type: 'email',
      notes: 'He confirmed the referral went in. Follow up after the OA.',
      followUpBy: d(3), followUpDone: false, _seed: true,
    },
    // Maya: one info session 47 days ago → going cold (alum threshold is 45)
    {
      personId: mayaId, applicationId: null, date: d(-47), type: 'infoSession',
      notes: 'EY Launch info session. She walked through assurance vs. tax tracks.',
      followUpBy: null, followUpDone: false, _seed: true,
    },
  ]);

  await db.bulkAdd('questions', [
    {
      companyId: pwcId, round: 'firstRound', type: 'behavioral',
      text: 'Tell me about a time you disagreed with a teammate.',
      answerOutline: 'Group project scope disagreement — pushed for smaller deliverable, backed it with timeline math, we shipped on time. Land on: disagree openly, commit fully.',
      createdAt: d(-2), _seed: true,
    },
    {
      companyId: deloitteId, round: 'oa', type: 'brainteaser',
      text: 'Game-based assessment: balloon risk/reward task.',
      answerOutline: 'Jordan’s advice: consistent moderate risk beats wild swings. They measure consistency, not max score.',
      createdAt: d(-4), _seed: true,
    },
    {
      companyId: pwcId, round: 'networking', type: 'behavioral',
      text: 'Why audit instead of tax or advisory?',
      answerOutline: 'Audit = see the whole business, client exposure early, best foundation for CPA. Mention shadowing story.',
      createdAt: d(-9), _seed: true,
    },
  ]);
}

// True if any sample rows remain (drives the Settings button visibility).
export async function hasSampleData() {
  const stores = ['companies', 'people', 'applications', 'interactions', 'questions'];
  for (const s of stores) {
    const rows = await db.getAll(s);
    if (rows.some((r) => r._seed)) return true;
  }
  return false;
}

export async function clearSampleData() {
  const stores = ['companies', 'people', 'applications', 'interactions', 'questions'];
  for (const s of stores) {
    const rows = await db.getAll(s);
    for (const r of rows) {
      if (r._seed) await db.del(s, r.id);
    }
  }
}
