export const DEFAULT_AWARDS = [
  { id: 'king', label: 'King', genderRule: 'male' },
  { id: 'queen', label: 'Queen', genderRule: 'female' },
  { id: 'prince', label: 'Prince', genderRule: 'male' },
  { id: 'princess', label: 'Princess', genderRule: 'female' },
  { id: 'most_popular', label: 'Most Popular Award', genderRule: 'any' },
];

export function normalizeGender(value, fallbackCategory = '') {
  const v = String(value || '').toLowerCase().trim();
  if (v === 'girl' || v === 'female' || v === 'f') return 'female';
  if (v === 'boy' || v === 'male' || v === 'm') return 'male';

  const cat = String(fallbackCategory || '').toLowerCase();
  if (cat === 'queen' || cat === 'princess') return 'female';
  return 'male';
}

export function genderLabel(gender) {
  return normalizeGender(gender) === 'female' ? 'Girl' : 'Boy';
}

export function formatAwardTitle(awardKey) {
  const key = String(awardKey || '').toLowerCase().trim();
  const found = DEFAULT_AWARDS.find((a) => a.id === key);
  if (found) return found.label;
  return key.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Determines whether an award is for boys ('male'), girls ('female'), or anyone ('any').
 * Accepts either an award string (id/name) or an award object ({ id, name }).
 */
export function getAwardGenderRule(award) {
  // 1. Prefer explicit admin-selected target_gender from the database
  if (typeof award === 'object' && award && award.target_gender) {
    const tg = String(award.target_gender).toLowerCase().trim();
    if (tg === 'male' || tg === 'female' || tg === 'any') return tg;
  }

  // 2. Fallback to ID / name heuristics only when target_gender is not set
  const idStr = typeof award === 'object' && award ? String(award.id || '') : String(award || '');
  const nameStr = typeof award === 'object' && award ? String(award.name || award.label || '') : '';
  const combined = `${idStr} ${nameStr}`.toLowerCase().trim();
  const idKey = idStr.toLowerCase().trim();

  const found = DEFAULT_AWARDS.find((a) => a.id === idKey);
  if (found) return found.genderRule;

  // Check female keywords before male keywords ("princess" contains "prince", "female" contains "male")
  if (
    combined.includes('queen') ||
    combined.includes('princess') ||
    combined.includes('female') ||
    combined.includes('girl') ||
    combined.includes('miss ') ||
    combined.includes('lady')
  ) {
    return 'female';
  }
  if (
    combined.includes('king') ||
    combined.includes('prince') ||
    combined.includes('male') ||
    combined.includes('boy') ||
    combined.includes('mr ') ||
    combined.includes('gentleman')
  ) {
    return 'male';
  }
  return 'any';
}

export function getAwardGenderLabel(award) {
  const rule = getAwardGenderRule(award);
  if (rule === 'male') return 'Boys';
  if (rule === 'female') return 'Girls';
  return 'All';
}

export function isCandidateEligibleForAward(candidate, award) {
  const rule = getAwardGenderRule(award);
  const g = normalizeGender(candidate?.gender, candidate?.category);
  if (rule === 'male') return g === 'male';
  if (rule === 'female') return g === 'female';
  return true;
}

/**
 * Returns awards that match the selected gender (including unisex 'any' awards).
 */
export function getEligibleAwardsForGender(awards, gender) {
  const g = normalizeGender(gender);
  return (Array.isArray(awards) ? awards : []).filter((award) => {
    const rule = getAwardGenderRule(award);
    return rule === 'any' || rule === g;
  });
}

/**
 * Returns active award IDs whose rule specifically matches the gender
 * (e.g. Boy -> king, prince; Girl -> queen, princess).
 */
export function getAutoSelectedAwardIds(awards, gender) {
  const g = normalizeGender(gender);
  return (Array.isArray(awards) ? awards : [])
    .filter((award) => award?.is_active !== false && getAwardGenderRule(award) === g)
    .map((award) => award.id);
}
