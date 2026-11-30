// Shared helpers for the admission / student-portal pages.

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Bihar', 'Chhattisgarh', 'Delhi', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other',
];

// Stages shown on the progress tracker (the last one is the decision).
export const TRACK_STAGES = [
  { id: 'Submitted', label: 'Application Submitted' },
  { id: 'Under Review', label: 'Under Review' },
  { id: 'Document Verification', label: 'Document Verification' },
  { id: 'Counsellor Call', label: 'Counsellor Call' },
  { id: 'University Review', label: 'University Review' },
  { id: 'Offer Received', label: 'Offer Received' },
];

const ORDER = [...TRACK_STAGES.map((s) => s.id), 'Offer Accepted', 'Admission Confirmed'];

// Index of the stage in the overall journey (-1 for drafts / rejected).
export const stageIndex = (stage) => ORDER.indexOf(stage);

export const fmtDate = (iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', opts);
};

export const fmtDateTime = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${fmtDate(iso)}, ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
};

export const readFileAsBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });

export const docTone = (status) => ({
  Verified: 'bg-emerald-50 text-emerald-700',
  Uploaded: 'bg-blue-50 text-blue-700',
  'Under Review': 'bg-amber-50 text-amber-700',
  Rejected: 'bg-rose-50 text-rose-700',
  Missing: 'bg-rose-50 text-rose-700',
}[status] || 'bg-slate-100 text-slate-600');

export const luhnValid = (digits) => {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    alt = !alt;
  }
  return digits.length >= 13 && sum % 10 === 0;
};

export const formatCardNumber = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
export const formatExpiry = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
};

// Allows saving a blob as a file via a temporary link.
export const openBlob = (blob) => {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
