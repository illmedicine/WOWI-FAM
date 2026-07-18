// A curated, small set of categories (rather than free text) so occupation data
// actually aggregates into something meaningful ("X% of the family are nurses")
// instead of fragmenting into "nurse" / "RN" / "registered nurse" as separate
// buckets. Each member picks their own — self-reported, same consent model as
// every other profile field.
export const OCCUPATION_CATEGORIES = [
  { value: 'police_officer', label: 'Police Officer', plural: 'Police Officers', icon: '🚓' },
  { value: 'firefighter', label: 'Firefighter', plural: 'Firefighters', icon: '🚒' },
  { value: 'military', label: 'Military', plural: 'Military Members', icon: '🎖️' },
  { value: 'government_official', label: 'Government Official', plural: 'Government Officials', icon: '🏛️' },
  { value: 'teacher', label: 'Teacher / Educator', plural: 'Teachers', icon: '📚' },
  { value: 'nurse', label: 'Nurse', plural: 'Nurses', icon: '💉' },
  { value: 'doctor', label: 'Doctor / Physician', plural: 'Doctors', icon: '🩺' },
  { value: 'healthcare_other', label: 'Healthcare (other)', plural: 'Healthcare Workers', icon: '⚕️' },
  { value: 'mechanic', label: 'Mechanic', plural: 'Mechanics', icon: '🔧' },
  { value: 'engineer', label: 'Engineer', plural: 'Engineers', icon: '⚙️' },
  { value: 'tradesperson', label: 'Tradesperson (electrician, plumber, etc.)', plural: 'Tradespeople', icon: '🛠️' },
  { value: 'actor_entertainer', label: 'Actor / Entertainer', plural: 'Actors/Entertainers', icon: '🎬' },
  { value: 'athlete', label: 'Athlete', plural: 'Athletes', icon: '🏅' },
  { value: 'lawyer', label: 'Lawyer', plural: 'Lawyers', icon: '⚖️' },
  { value: 'business_owner', label: 'Business Owner', plural: 'Business Owners', icon: '💼' },
  { value: 'student', label: 'Student', plural: 'Students', icon: '🎓' },
  { value: 'retired', label: 'Retired', plural: 'Retirees', icon: '🌅' },
  { value: 'other', label: 'Other', plural: 'Other', icon: '✨' },
];

export function occupationLabel(value) {
  return OCCUPATION_CATEGORIES.find((o) => o.value === value)?.label ?? value;
}

export function occupationPlural(value) {
  return OCCUPATION_CATEGORIES.find((o) => o.value === value)?.plural ?? value;
}

export function occupationIcon(value) {
  return OCCUPATION_CATEGORIES.find((o) => o.value === value)?.icon ?? '✨';
}
