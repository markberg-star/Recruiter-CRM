// match.js — client-side keyword match rating (spec §2, Option A). No AI calls.
//
// Score = matched resume-keyword weight (required-bucket hits ×1.5)
//         ÷ total weight of all skill terms found in the JD (matched resume
//           keywords + known-skills dictionary terms you don't have)
//         × 100
//
// Three outputs: score (0–100), hits (your keywords the JD wants),
// gaps (JD terms from the known-skills dictionary you DON'T have).

// ~60 common accounting/finance JD terms. Without this dictionary we could
// only detect what matches, never what's missing.
export const JD_DICTIONARY = [
  { label: 'Excel', aliases: ['microsoft excel', 'advanced excel'] },
  { label: 'VLOOKUP', aliases: ['vlookups', 'xlookup'] },
  { label: 'Pivot Tables', aliases: ['pivot table', 'pivottables'] },
  { label: 'VBA', aliases: ['excel macros', 'macros'] },
  { label: 'PowerPoint', aliases: ['microsoft powerpoint'] },
  { label: 'Tableau', aliases: [] },
  { label: 'Power BI', aliases: ['powerbi'] },
  { label: 'Alteryx', aliases: [] },
  { label: 'SQL', aliases: [] },
  { label: 'Python', aliases: [] },
  { label: 'R', aliases: ['r programming'] },
  { label: 'Data Analytics', aliases: ['data analysis', 'analytics'] },
  { label: 'Data Visualization', aliases: ['data visualisation'] },
  { label: 'Machine Learning', aliases: [] },
  { label: 'RPA', aliases: ['robotic process automation', 'uipath'] },
  { label: 'Blockchain', aliases: [] },
  { label: 'GAAP', aliases: ['us gaap', 'u s gaap'] },
  { label: 'IFRS', aliases: [] },
  { label: 'SOX', aliases: ['sarbanes oxley', 'section 404'] },
  { label: 'PCAOB', aliases: [] },
  { label: 'SEC Reporting', aliases: ['sec filings', '10 k', '10 q'] },
  { label: 'COSO', aliases: [] },
  { label: 'Internal Controls', aliases: ['internal control', 'control testing'] },
  { label: 'Internal Audit', aliases: [] },
  { label: 'Audit', aliases: ['auditing', 'external audit'] },
  { label: 'Assurance', aliases: [] },
  { label: 'Tax', aliases: ['taxation', 'tax compliance', 'tax returns'] },
  { label: 'Financial Statements', aliases: ['financial statement'] },
  { label: 'Financial Reporting', aliases: [] },
  { label: 'Financial Modeling', aliases: ['financial modelling', 'financial models'] },
  { label: 'Valuation', aliases: ['valuations', 'dcf'] },
  { label: 'Forecasting', aliases: ['forecasts'] },
  { label: 'Budgeting', aliases: ['budgets', 'budget preparation'] },
  { label: 'Variance Analysis', aliases: [] },
  { label: 'FP&A', aliases: ['financial planning and analysis', 'fp a'] },
  { label: 'Reconciliation', aliases: ['reconciliations', 'account reconciliation', 'bank reconciliation'] },
  { label: 'Journal Entries', aliases: ['journal entry'] },
  { label: 'General Ledger', aliases: ['gl'] },
  { label: 'Accounts Payable', aliases: ['ap'] },
  { label: 'Accounts Receivable', aliases: ['ar'] },
  { label: 'Payroll', aliases: [] },
  { label: 'Month-End Close', aliases: ['month end close', 'period close', 'close process'] },
  { label: 'Consolidation', aliases: ['consolidations'] },
  { label: 'Due Diligence', aliases: [] },
  { label: 'M&A', aliases: ['mergers and acquisitions', 'm a'] },
  { label: 'Treasury', aliases: [] },
  { label: 'Risk Assessment', aliases: ['risk management', 'risk advisory'] },
  { label: 'Regulatory Compliance', aliases: ['compliance'] },
  { label: 'QuickBooks', aliases: ['quick books'] },
  { label: 'SAP', aliases: [] },
  { label: 'Oracle', aliases: ['oracle erp'] },
  { label: 'NetSuite', aliases: [] },
  { label: 'Workday', aliases: [] },
  { label: 'ERP Systems', aliases: ['erp'] },
  { label: 'CPA-track', aliases: ['cpa', 'cpa eligibility', 'cpa exam', '150 credit'] },
  { label: 'CFA', aliases: ['cfa program'] },
  { label: 'CMA', aliases: [] },
  { label: 'CISA', aliases: [] },
  { label: 'Client Service', aliases: ['client facing', 'client relationships'] },
  { label: 'Project Management', aliases: [] },
  { label: 'Communication', aliases: ['communication skills', 'written and verbal'] },
  { label: 'Leadership', aliases: [] },
  { label: 'Teamwork', aliases: ['team player', 'collaboration', 'collaborative'] },
  { label: 'Problem Solving', aliases: ['critical thinking', 'analytical skills'] },
  { label: 'Attention to Detail', aliases: ['detail oriented'] },
];

// Default resume keyword profile — sensible starting point for an accounting
// major, editable in Settings. weight 2 = core skill, weight 1 = supporting.
export function defaultResumeProfile(today) {
  return {
    id: 1,
    keywords: [
      { term: 'excel', weight: 2, aliases: ['microsoft excel', 'vlookup', 'xlookup', 'pivot tables'] },
      { term: 'gaap', weight: 2, aliases: ['us gaap'] },
      { term: 'audit', weight: 2, aliases: ['auditing', 'assurance'] },
      { term: 'financial statements', weight: 2, aliases: ['financial statement analysis'] },
      { term: 'financial accounting', weight: 2, aliases: ['accounting'] },
      { term: 'quickbooks', weight: 1, aliases: [] },
      { term: 'python', weight: 1, aliases: [] },
      { term: 'data analysis', weight: 1, aliases: ['data analytics', 'analytics'] },
      { term: 'reconciliation', weight: 1, aliases: ['reconciliations', 'bank reconciliation'] },
      { term: 'journal entries', weight: 1, aliases: ['journal entry'] },
      { term: 'powerpoint', weight: 1, aliases: ['microsoft powerpoint'] },
      { term: 'financial modeling', weight: 1, aliases: ['financial models'] },
      { term: 'bookkeeping', weight: 1, aliases: [] },
      { term: 'leadership', weight: 1, aliases: [] },
      { term: 'teamwork', weight: 1, aliases: ['collaboration', 'team player'] },
      { term: 'communication', weight: 1, aliases: ['communication skills'] },
      { term: 'client service', weight: 1, aliases: ['customer service'] },
      { term: 'cpa', weight: 1, aliases: ['cpa track', 'cpa eligibility'] },
    ],
    updatedAt: today,
  };
}

// Lowercase, strip punctuation to spaces, collapse whitespace (spec step 2).
function normalize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Whole-word/phrase presence check via space padding.
function contains(normText, phrase) {
  const p = normalize(phrase);
  if (!p) return false;
  return (' ' + normText + ' ').includes(' ' + p + ' ');
}

// Split the JD into "required" and "preferred" buckets when those headers
// exist (spec step 3); otherwise everything is one required-less bucket.
function splitBuckets(jdText) {
  const text = jdText || '';
  const reqRe = /^.{0,40}(required|requirements|qualifications|must have|minimum)/im;
  const prefRe = /^.{0,40}(preferred|nice to have|desirable|a plus|bonus)/im;
  const reqMatch = reqRe.exec(text);
  const prefMatch = prefRe.exec(text);
  if (reqMatch && prefMatch) {
    const reqStart = reqMatch.index;
    const prefStart = prefMatch.index;
    if (reqStart < prefStart) {
      return { required: text.slice(reqStart, prefStart), hasBuckets: true };
    }
    return { required: text.slice(reqStart), hasBuckets: true };
  }
  if (reqMatch) return { required: text.slice(reqMatch.index), hasBuckets: true };
  return { required: '', hasBuckets: false };
}

// Does any of this keyword's surface forms (term + aliases) appear in `norm`?
function keywordIn(norm, term, aliases) {
  if (contains(norm, term)) return true;
  return (aliases || []).some((a) => contains(norm, a));
}

export function computeMatch(jdText, resumeKeywords) {
  const norm = normalize(jdText);
  const { required, hasBuckets } = splitBuckets(jdText);
  const normRequired = normalize(required);
  // ×1.5 for hits inside the required bucket; if no headers, flat ×1
  const mult = (term, aliases) =>
    hasBuckets && keywordIn(normRequired, term, aliases) ? 1.5 : 1;

  // Hits: resume keywords present anywhere in the JD
  const hits = [];
  let matchedWeight = 0;
  const coveredForms = new Set(); // all surface forms you have, for gap exclusion
  for (const kw of resumeKeywords || []) {
    coveredForms.add(normalize(kw.term));
    for (const a of kw.aliases || []) coveredForms.add(normalize(a));
    if (keywordIn(norm, kw.term, kw.aliases)) {
      const w = (kw.weight || 1) * mult(kw.term, kw.aliases);
      matchedWeight += w;
      hits.push(kw.term);
    }
  }

  // Gaps: dictionary terms the JD wants that none of your keywords cover
  const gaps = [];
  let gapWeight = 0;
  for (const entry of JD_DICTIONARY) {
    if (!keywordIn(norm, entry.label, entry.aliases)) continue;
    const forms = [normalize(entry.label), ...entry.aliases.map(normalize)];
    if (forms.some((f) => coveredForms.has(f))) continue; // you have it
    gaps.push(entry.label);
    gapWeight += 1 * mult(entry.label, entry.aliases);
  }

  // Denominator: total weight of all skill terms found in the JD
  const totalWeight = matchedWeight + gapWeight;
  const score = totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0;
  return { score, hits, gaps, foundAnything: totalWeight > 0 };
}
