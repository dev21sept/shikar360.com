// Best Match engine: scores a college (0-100) against the student's quiz preferences.
// Pure functions - no network, so it works for any college object returned by the API.
import { approvalLabels, numberFrom } from './college';

export const DEFAULT_PREFS = {
  course: '',            // '' = any course
  budgetMin: 50000,
  budgetMax: 500000,
  duration: 'Any',       // 'Any' | 1 | 2 | 3
  mode: 'Any',           // 'Any' | '100% Online' | 'Blended' | 'On Campus'
  priorities: [],        // up to 3 ids from PRIORITIES
  location: 'Any',       // 'Any' | state name (tie-breaker)
  goal: '',
};

export const PRIORITIES = [
  { id: 'placement', label: 'Placement Support' },
  { id: 'fees', label: 'Affordable Fees' },
  { id: 'brand', label: 'Top University Brand' },
  { id: 'industry', label: 'Industry Exposure' },
  { id: 'flexible', label: 'Flexible Learning' },
  { id: 'global', label: 'Global Recognition' },
];

export const GOALS = ['Better Career Opportunities', 'Higher Salary', 'Switch Career', 'Skill Upgrade', 'Start My Own Business'];

export const BUDGET_LIMITS = { min: 25000, max: 2000000, step: 25000 };

const BASE_WEIGHTS = { placement: 30, fees: 25, experience: 20, reputation: 15, accreditation: 10 };

export const COMPONENT_LABELS = {
  placement: 'Placement & Recruiters',
  fees: 'Fees & Value',
  experience: 'Learning Experience',
  reputation: 'University Reputation',
  accreditation: 'Accreditation',
};

const clamp01 = (n) => Math.max(0, Math.min(1, n));

// Weights shift towards what the student said matters most.
function weightsFor(prefs) {
  const w = { ...BASE_WEIGHTS };
  const p = prefs.priorities || [];
  if (p.includes('placement')) w.placement += 10;
  if (p.includes('industry')) w.placement += 5;
  if (p.includes('fees')) w.fees += 10;
  if (p.includes('flexible')) w.experience += 8;
  if (p.includes('brand')) w.reputation += 8;
  if (p.includes('global')) { w.reputation += 4; w.accreditation += 4; }
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  Object.keys(w).forEach((k) => { w[k] = (w[k] / total) * 100; });
  return w;
}

// The course offering that best matches the quiz course (or the cheapest one).
export function pickOffering(college, courseName) {
  const offerings = college.collegeCourses || [];
  if (!offerings.length) return null;
  if (courseName) {
    const q = courseName.toLowerCase();
    const hit = offerings.find((o) => (o.course?.name || '').toLowerCase().includes(q));
    if (hit) return hit;
  }
  return [...offerings].sort((a, b) => (Number(a.totalFee) || Infinity) - (Number(b.totalFee) || Infinity))[0];
}

export function feeFor(college, courseName) {
  const o = pickOffering(college, courseName);
  return Number(o?.totalFee) || Number(college.topCourseFee) || 0;
}

export const emiFor = (fee, months = 24) => (fee ? Math.round(fee / months) : 0);

export function matchLabel(score) {
  if (score >= 90) return { text: 'Excellent Match', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', ring: '#16a34a' };
  if (score >= 80) return { text: 'Very Good Match', tone: 'bg-emerald-50 text-emerald-600 border-emerald-200', ring: '#22c55e' };
  if (score >= 70) return { text: 'Good Match', tone: 'bg-amber-50 text-amber-700 border-amber-200', ring: '#f59e0b' };
  return { text: 'Fair Match', tone: 'bg-slate-100 text-slate-600 border-slate-200', ring: '#94a3b8' };
}

export function hasPreferences(prefs) {
  return !!prefs && !!prefs.completedAt;
}

export function computeMatch(college, prefsIn) {
  const prefs = { ...DEFAULT_PREFS, ...(prefsIn || {}) };
  const w = weightsFor(prefs);
  const offering = pickOffering(college, prefs.course);
  const fee = feeFor(college, prefs.course);
  const stats = college.placementStats || {};
  const labels = approvalLabels(college);
  const rating = Number(college.rating) || 0;
  const learning = `${college.learningMode || ''} ${offering?.mode || ''}`.toLowerCase();

  // --- fees: how well the total fee fits the budget range
  let fees;
  if (!fee) fees = 0.6;
  else if (fee <= prefs.budgetMax) fees = fee >= prefs.budgetMin ? 1 : 0.95;
  else fees = clamp01(1 - ((fee - prefs.budgetMax) / prefs.budgetMax) * 1.2);

  // --- placement: rate, average package, recruiter count
  const rate = stats.rate != null ? clamp01(stats.rate / 100) : 0.7;
  const avg = numberFrom(stats.average ?? offering?.averagePackage ?? college.averagePackage);
  const pkg = avg ? clamp01(avg / 8) : 0.55;
  const recruiterCount = stats.recruitersCount || (college.recruiters || []).length || 0;
  const recruiters = recruiterCount ? clamp01(recruiterCount / 100) : 0.5;
  const placement = 0.4 * rate + 0.35 * pkg + 0.25 * recruiters;

  // --- learning experience: student rating + duration + mode fit
  const years = parseFloat(offering?.duration) || 0;
  const durationFit = prefs.duration === 'Any' || !years ? 1 : Math.abs(years - Number(prefs.duration)) < 0.5 ? 1 : 0.6;
  let modeFit = 1;
  if (prefs.mode === '100% Online') modeFit = learning.includes('online') ? 1 : 0.4;
  else if (prefs.mode === 'Blended') modeFit = /blend|part|hybrid/.test(learning) ? 1 : 0.7;
  else if (prefs.mode === 'On Campus') modeFit = /campus|full/.test(learning) || !learning.trim() ? 1 : 0.5;
  const experience = 0.6 * clamp01(rating / 5) + 0.2 * durationFit + 0.2 * modeFit;

  // --- reputation: NIRF rank / platform score / rating / age
  let reputation;
  if (college.nirfRanking) reputation = 0.5 * clamp01(1 - college.nirfRanking / 150) + 0.5 * clamp01(rating / 5);
  else {
    const age = college.establishedYear ? clamp01((new Date().getFullYear() - college.establishedYear) / 40) : 0.4;
    reputation = clamp01(rating / 5) * 0.85 + age * 0.15;
  }
  if (college.score) reputation = 0.6 * reputation + 0.4 * clamp01(college.score / 10);

  // --- accreditation: number of approvals + NAAC grade
  const joined = labels.join(' ').toUpperCase();
  let naac = 0;
  if (/NAAC\s*A\+\+/.test(joined)) naac = 0.4;
  else if (/NAAC\s*A\+/.test(joined)) naac = 0.33;
  else if (/NAAC\s*A\b/.test(joined)) naac = 0.27;
  else if (/NAAC/.test(joined)) naac = 0.2;
  const accreditation = clamp01(Math.min(labels.length / 3, 1) * 0.6 + naac);

  const comps = { placement, fees, experience, reputation, accreditation };
  let total = Object.keys(comps).reduce((s, k) => s + w[k] * comps[k], 0);

  // Location is only a tie-breaker.
  const locHit = prefs.location !== 'Any' && (college.state === prefs.location || college.city === prefs.location);
  if (locHit) total += 1.5;

  const score = Math.max(0, Math.min(99, Math.round(total)));

  const breakdown = Object.keys(comps).map((k) => ({
    key: k,
    label: COMPONENT_LABELS[k],
    pct: Math.round(comps[k] * 100),
    points: Math.round(w[k] * comps[k]),
    max: Math.round(w[k]),
  }));

  // --- human-readable reasons, strongest signals first
  const reasons = [];
  if (fees >= 0.9 && fee) reasons.push('Fits your budget range');
  if (placement >= 0.75) reasons.push('Excellent placement support');
  else if (placement >= 0.6) reasons.push('Good placement record');
  if (prefs.mode === '100% Online' && modeFit === 1 && learning.includes('online')) reasons.push('Flexible 100% online learning');
  if (prefs.duration !== 'Any' && durationFit === 1 && years) reasons.push(`Matches your ${prefs.duration}-year duration`);
  if (reputation >= 0.75) reasons.push('Strong brand value');
  else if (reputation >= 0.6) reasons.push('Recognized & trusted brand');
  if (rating >= 4.2) reasons.push('High student satisfaction');
  else if (rating >= 4) reasons.push('Positive student feedback');
  if (accreditation >= 0.8) reasons.push('Strong accreditations (UGC, AICTE, NAAC)');
  if ((prefs.priorities || []).includes('industry') && recruiterCount >= 50) reasons.push(`Industry exposure with ${recruiterCount}+ recruiters`);
  if (locHit) reasons.push(`Located in ${prefs.location}`);
  ['Verified & updated information', 'Free counselling available', 'Transparent fee structure'].forEach((r) => { if (reasons.length < 3) reasons.push(r); });

  return { score, label: matchLabel(score), breakdown, reasons: reasons.slice(0, 6), fee, offering };
}

export function rankColleges(colleges, prefs) {
  return colleges
    .map((college) => ({ college, match: computeMatch(college, prefs) }))
    .sort((a, b) => b.match.score - a.match.score || (b.college.rating || 0) - (a.college.rating || 0));
}

// Does this college offer a course whose name contains `courseName`?
export function offersCourse(college, courseName) {
  if (!courseName) return true;
  const q = courseName.toLowerCase();
  return (college.collegeCourses || []).some((o) => (o.course?.name || '').toLowerCase().includes(q));
}
