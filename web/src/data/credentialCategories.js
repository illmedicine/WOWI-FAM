// Licenses, degrees, and certifications a member can claim about themselves.
// The platform never looks anyone up in an external database — the member
// claims the credential, and because licensing records are public BY DESIGN
// (verification is their purpose), we link to the official public lookup
// registry so anyone can verify the claim through the authoritative source.
// `verifyUrl` is only set where a real national public lookup exists; null
// means "verify via your state's licensing board" (state-by-state URLs vary
// too much to hardcode reliably).
export const CREDENTIAL_CATEGORIES = [
  // Licensed professions with national public lookups
  {
    value: 'rn',
    label: 'Registered Nurse (RN)',
    plural: 'Registered Nurses',
    icon: '💉',
    group: 'Professional Licenses',
    verifyUrl: 'https://www.nursys.com/LQC/LQCSearch.aspx',
    verifyName: 'Nursys (official national RN registry)',
  },
  {
    value: 'physician',
    label: 'Physician (MD / DO)',
    plural: 'Physicians',
    icon: '🩺',
    group: 'Professional Licenses',
    verifyUrl: 'https://www.docinfo.org/',
    verifyName: 'DocInfo (Federation of State Medical Boards)',
  },
  {
    value: 'cpa',
    label: 'Certified Public Accountant (CPA)',
    plural: 'CPAs',
    icon: '🧾',
    group: 'Professional Licenses',
    verifyUrl: 'https://cpaverify.org/',
    verifyName: 'CPAverify (official national CPA registry)',
  },
  {
    value: 'pilot',
    label: 'FAA-Certificated Pilot',
    plural: 'Pilots',
    icon: '✈️',
    group: 'Professional Licenses',
    verifyUrl: 'https://amsrvs.registry.faa.gov/airmeninquiry/',
    verifyName: 'FAA Airmen Inquiry (official registry)',
  },
  {
    value: 'emt',
    label: 'EMT / Paramedic (NREMT)',
    plural: 'EMTs/Paramedics',
    icon: '🚑',
    group: 'Professional Licenses',
    verifyUrl: 'https://www.nremt.org/verify-credentials',
    verifyName: 'NREMT credential verification',
  },
  {
    value: 'realtor',
    label: 'Real Estate Licensee',
    plural: 'Real Estate Licensees',
    icon: '🏠',
    group: 'Professional Licenses',
    verifyUrl: 'https://www.arello.org/license-verification/',
    verifyName: 'ARELLO national license verification',
  },
  // Licensed professions verified state-by-state (no single national lookup)
  {
    value: 'attorney',
    label: 'Attorney (Bar-licensed)',
    plural: 'Attorneys',
    icon: '⚖️',
    group: 'Professional Licenses',
    verifyUrl: null,
    verifyName: "your state bar association's public directory",
  },
  {
    value: 'pe',
    label: 'Professional Engineer (PE)',
    plural: 'Professional Engineers',
    icon: '⚙️',
    group: 'Professional Licenses',
    verifyUrl: null,
    verifyName: "your state engineering board's license lookup",
  },
  {
    value: 'teacher_license',
    label: 'Licensed Teacher / Educator',
    plural: 'Licensed Teachers',
    icon: '📚',
    group: 'Professional Licenses',
    verifyUrl: null,
    verifyName: "your state Department of Education's educator lookup",
  },
  {
    value: 'contractor',
    label: 'Licensed Contractor',
    plural: 'Licensed Contractors',
    icon: '🏗️',
    group: 'Professional Licenses',
    verifyUrl: null,
    verifyName: "your state contractor licensing board's lookup",
  },
  {
    value: 'electrician',
    label: 'Licensed Electrician',
    plural: 'Licensed Electricians',
    icon: '⚡',
    group: 'Professional Licenses',
    verifyUrl: null,
    verifyName: "your state licensing board's lookup",
  },
  {
    value: 'plumber',
    label: 'Licensed Plumber',
    plural: 'Licensed Plumbers',
    icon: '🔧',
    group: 'Professional Licenses',
    verifyUrl: null,
    verifyName: "your state licensing board's lookup",
  },
  {
    value: 'cosmetology',
    label: 'Licensed Barber / Cosmetologist',
    plural: 'Licensed Barbers/Cosmetologists',
    icon: '💈',
    group: 'Professional Licenses',
    verifyUrl: null,
    verifyName: "your state cosmetology board's lookup",
  },
  {
    value: 'notary',
    label: 'Notary Public',
    plural: 'Notaries',
    icon: '📜',
    group: 'Official Appointments',
    verifyUrl: null,
    verifyName: "your Secretary of State's notary search",
  },
  {
    value: 'elected_official',
    label: 'Elected / Appointed Public Official',
    plural: 'Public Officials',
    icon: '🏛️',
    group: 'Official Appointments',
    verifyUrl: null,
    verifyName: 'official government rosters for the office held',
  },
  // Degrees — self-attested (no free public national degree registry exists)
  {
    value: 'associate',
    label: "Associate Degree",
    plural: 'Associate Degrees',
    icon: '🎓',
    group: 'Degrees',
    verifyUrl: null,
    verifyName: null,
  },
  {
    value: 'bachelors',
    label: "Bachelor's Degree",
    plural: "Bachelor's Degrees",
    icon: '🎓',
    group: 'Degrees',
    verifyUrl: null,
    verifyName: null,
  },
  {
    value: 'masters',
    label: "Master's Degree",
    plural: "Master's Degrees",
    icon: '🎓',
    group: 'Degrees',
    verifyUrl: null,
    verifyName: null,
  },
  {
    value: 'doctorate',
    label: 'Doctorate (PhD, EdD, etc.)',
    plural: 'Doctorates',
    icon: '🎓',
    group: 'Degrees',
    verifyUrl: null,
    verifyName: null,
  },
  {
    value: 'trade_cert',
    label: 'Trade / Industry Certification',
    plural: 'Trade Certifications',
    icon: '🛠️',
    group: 'Certifications',
    verifyUrl: null,
    verifyName: "the issuing organization's public verification page",
  },
];

export function credentialMeta(value) {
  return CREDENTIAL_CATEGORIES.find((c) => c.value === value) ?? null;
}

export function credentialLabel(value) {
  return credentialMeta(value)?.label ?? value;
}

export function credentialPlural(value) {
  return credentialMeta(value)?.plural ?? value;
}

export function credentialIcon(value) {
  return credentialMeta(value)?.icon ?? '📜';
}
