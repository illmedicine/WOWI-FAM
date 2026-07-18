// Approximate share of the U.S. employed workforce per occupation category,
// in PERCENT, derived from public-domain U.S. Bureau of Labor Statistics
// Occupational Employment and Wage Statistics (May 2023, ~151.8M employed);
// military share from DoD active-duty counts. Deliberately rounded — these
// power "your family is ~Nx the national share" insights, not payroll math.
// null = no clean BLS mapping (don't show a comparison for it).
export const BLS_NATIONAL_SHARE = {
  police_officer: 0.43,
  firefighter: 0.21,
  military: 0.85,
  government_official: null,
  teacher: 2.5,
  nurse: 2.1,
  doctor: 0.54,
  healthcare_other: 6.0,
  mechanic: 0.51,
  engineer: 1.05,
  tradesperson: 2.0,
  actor_entertainer: 0.04,
  athlete: 0.01,
  lawyer: 0.48,
  business_owner: null,
  student: null,
  retired: null,
  other: null,
};

// BLS (2021): roughly 24% of employed Americans hold an active occupational
// license or certification — the baseline for "credential density" insights.
export const NATIONAL_CREDENTIAL_RATE = 24;

// Career clusters for dominant-pattern detection, with a famous, well-documented
// career dynasty as the fun historical parallel (all are public figures already
// in or consistent with the Famous Families gallery).
export const CAREER_CLUSTERS = [
  {
    id: 'service_protection',
    label: 'Service & Protection',
    icon: '🛡️',
    occupations: ['police_officer', 'firefighter', 'military'],
    dynasty: null,
  },
  {
    id: 'healthcare',
    label: 'Healthcare & Healing',
    icon: '⚕️',
    occupations: ['nurse', 'doctor', 'healthcare_other'],
    dynasty: 'the Curies — four Nobel Prizes across two generations of scientists',
  },
  {
    id: 'education',
    label: 'Education',
    icon: '📚',
    occupations: ['teacher'],
    dynasty: 'the Bachs — who taught and passed music down for over 200 years',
  },
  {
    id: 'stem_trades',
    label: 'Engineering & Skilled Trades',
    icon: '⚙️',
    occupations: ['engineer', 'mechanic', 'tradesperson'],
    dynasty: 'the Curies — a family built on technical mastery',
  },
  {
    id: 'law_business',
    label: 'Law & Business',
    icon: '💼',
    occupations: ['lawyer', 'business_owner'],
    dynasty: 'the Rothschilds and Medicis — multi-generation family enterprises',
  },
  {
    id: 'public_service',
    label: 'Public Service',
    icon: '🏛️',
    occupations: ['government_official'],
    dynasty: 'the Kennedys — generations in public office',
  },
  {
    id: 'arts_athletics',
    label: 'Arts & Athletics',
    icon: '🎭',
    occupations: ['actor_entertainer', 'athlete'],
    dynasty: 'the Barrymores (four generations of actors), the Mannings (three NFL quarterbacks), and the Wallendas (seven generations of aerialists)',
  },
];
