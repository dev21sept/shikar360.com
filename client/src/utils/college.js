// Shared helpers for college listing cards, the detail page and the admin editor.

// Tabs shown on the college detail page. `id` is the URL segment
// (/colleges/:slug/:tab) and the key inside college.sections.
export const COLLEGE_TABS = [
  // First PRIMARY_TAB_COUNT tabs sit in the tab bar; the rest go under "More".
  { id: 'info', label: 'Overview' },
  { id: 'courses', label: 'Courses & Fees' },
  { id: 'eligibility', label: 'Eligibility' },
  { id: 'admission', label: 'Admission Process' },
  { id: 'placement', label: 'Placements', badge: 'New' },
  { id: 'ranking', label: 'Rankings & Recognition' },
  { id: 'reviews', label: 'Student Reviews' },
  { id: 'faqs', label: 'FAQs' },
  { id: 'cutoff', label: 'CutOff' },
  { id: 'department', label: 'Department' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'scholarship', label: 'Scholarship' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'news', label: 'News & Articles' },
  { id: 'hostel', label: 'Hostel' },
  { id: 'qna', label: 'Q&A' },
  { id: 'community', label: 'Community' },
  { id: 'compare', label: 'College Compare' },
  { id: 'profile', label: 'Profile' },
];

export const PRIMARY_TAB_COUNT = 8;

// Tabs whose main content is free text written by the admin.
// (reviews / gallery / compare are built from other data.)
export const EDITABLE_SECTION_TABS = COLLEGE_TABS.filter(
  (t) => !['reviews', 'gallery', 'compare'].includes(t.id)
);

// Admission cycle being advertised: from July onward, it's next year's intake.
export function admissionYear(date = new Date()) {
  return date.getMonth() >= 6 ? date.getFullYear() + 1 : date.getFullYear();
}

// 1174000 -> "11.74 Lacs", 127000 -> "1.27 Lacs", 7000 -> "7,000"
export function formatFeeShort(rupees) {
  const n = Number(rupees);
  if (!n) return null;
  if (n >= 10000000) return `${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `${(n / 100000).toFixed(2)} Lacs`;
  return n.toLocaleString('en-IN');
}

// 175000 -> "₹1,75,000"
export function formatINR(rupees) {
  const n = Number(rupees);
  return n ? `₹${n.toLocaleString('en-IN')}` : null;
}

// 5.1 -> "₹5.10 LPA"; strings such as "₹7.5 LPA" pass through unchanged.
export function formatLPA(value) {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return `₹${value.toFixed(2)} LPA`;
  return String(value);
}

// First number found in a string like "₹12.5 LPA" (used to rank colleges).
export function numberFrom(value) {
  if (typeof value === 'number') return value;
  const m = String(value ?? '').replace(/,/g, '').match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : 0;
}

// Approval / recognition labels for a college: ["UGC Entitled", "AICTE"...]
export function approvalLabels(college) {
  const fromBodies = (college.ApprovalBodies || []).map((b) => {
    const grade = b.CollegeApproval?.grade;
    if (!grade) return b.code;
    // "UGC" + "UGC Recognized" -> "UGC Recognized" (don't repeat the body's code)
    return grade.toUpperCase().includes(String(b.code).toUpperCase()) ? grade : `${b.code} ${grade}`;
  });
  if (fromBodies.length) return fromBodies;
  return String(college.approvalsText || '').split(/[,|/]/).map((s) => s.trim()).filter(Boolean);
}

export function initials(name = '') {
  const clean = name.replace(/\[.*?\]|\(.*?\)/g, '').split(/[\s-]+/).filter((w) => /^[A-Za-z]/.test(w));
  return (clean[0]?.[0] || '') + (clean[1]?.[0] || '');
}

// Stable colour per college for the initials logo fallback.
const LOGO_COLOURS = ['#b91c1c', '#1d4ed8', '#047857', '#7c3aed', '#c2410c', '#0e7490', '#be185d', '#4d7c0f'];
export function logoColour(name = '') {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return LOGO_COLOURS[h % LOGO_COLOURS.length];
}

export function formatUpdateDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ (\d{4})$/, ', $1');
}

// Only allow http(s) links or site-relative paths in admin-entered content.
export function safeHref(url) {
  if (!url) return null;
  const u = String(url).trim();
  if (/^https?:\/\//i.test(u) || u.startsWith('/')) return u;
  return null;
}
