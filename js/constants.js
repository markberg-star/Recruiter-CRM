// constants.js — shared vocabulary: stages, interaction types, role types, tiers.

export const STAGE_LABELS = {
  researching: 'Researching',
  applied: 'Applied',
  oa: 'OA',
  firstRound: 'Round 1',
  finalRound: 'Final Round',
  offer: 'Offer',
  rejected: 'Rejected',
  ghosted: 'Ghosted',
  withdrew: 'Withdrew',
};

// Active kanban columns, left to right. Terminal stages collapse into "Closed".
export const ACTIVE_STAGES = ['researching', 'applied', 'oa', 'firstRound', 'finalRound'];
export const TERMINAL_STAGES = ['offer', 'rejected', 'ghosted', 'withdrew'];
export const ALL_STAGES = [...ACTIVE_STAGES, ...TERMINAL_STAGES];

export const INTERACTION_TYPES = [
  { key: 'email',      label: 'Email',        icon: 'mail' },
  { key: 'coffeeChat', label: 'Coffee Chat',  icon: 'coffee' },
  { key: 'careerFair', label: 'Career Fair',  icon: 'flag' },
  { key: 'interview',  label: 'Interview',    icon: 'mic' },
  { key: 'infoSession',label: 'Info Session', icon: 'presentation' },
  { key: 'linkedin',   label: 'LinkedIn',     icon: 'linkedin' },
  { key: 'other',      label: 'Other',        icon: 'dots' },
];

export const INTERACTION_LABELS = Object.fromEntries(
  INTERACTION_TYPES.map((t) => [t.key, t.label])
);
export const INTERACTION_ICONS = Object.fromEntries(
  INTERACTION_TYPES.map((t) => [t.key, t.icon])
);

export const ROLE_TYPES = [
  { key: 'recruiter', label: 'Recruiter' },
  { key: 'alum',      label: 'Alum' },
  { key: 'partner',   label: 'Partner' },
  { key: 'peer',      label: 'Peer' },
  { key: 'other',     label: 'Other' },
];
export const ROLE_LABELS = Object.fromEntries(ROLE_TYPES.map((r) => [r.key, r.label]));

export const TIERS = [
  { key: 'big4',     label: 'Big Four' },
  { key: 'nextTier', label: 'Next Tier' },
  { key: 'other',    label: 'Other' },
];
export const TIER_LABELS = Object.fromEntries(TIERS.map((t) => [t.key, t.label]));

export const ROUNDS = [
  { key: 'networking', label: 'Networking' },
  { key: 'oa',         label: 'OA' },
  { key: 'firstRound', label: 'Round 1' },
  { key: 'finalRound', label: 'Final Round' },
];
export const ROUND_LABELS = Object.fromEntries(ROUNDS.map((r) => [r.key, r.label]));

export const QUESTION_TYPES = [
  { key: 'behavioral',  label: 'Behavioral' },
  { key: 'technical',   label: 'Technical' },
  { key: 'case',        label: 'Case' },
  { key: 'brainteaser', label: 'Brainteaser' },
];
export const QUESTION_TYPE_LABELS = Object.fromEntries(
  QUESTION_TYPES.map((q) => [q.key, q.label])
);
