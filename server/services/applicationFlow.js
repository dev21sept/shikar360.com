// Business rules for the admission journey: stages, required documents,
// offer + scholarship + instalment plan, and payment summaries.

// Student-facing workflow. `STAGE_TO_STATUS` keeps the legacy `status` enum in sync so the
// existing admin dashboard (which only knows the old values) keeps working.
export const PROGRESS_STAGES = [
  'Submitted', 'Under Review', 'Document Verification', 'Counsellor Call', 'University Review', 'Offer Received',
];
export const POST_OFFER_STAGES = ['Offer Accepted', 'Admission Confirmed'];
export const ALL_STAGES = [...PROGRESS_STAGES, ...POST_OFFER_STAGES];

export const STAGE_TO_STATUS = {
  Draft: 'Submitted',
  Submitted: 'Submitted',
  'Under Review': 'Under Review',
  'Document Verification': 'Document Verification',
  'Counsellor Call': 'Interview Scheduled',
  'University Review': 'Under Review',
  'Offer Received': 'Accepted',
  'Offer Accepted': 'Accepted',
  'Admission Confirmed': 'Enrolled',
  Rejected: 'Rejected',
};

// Legacy admin statuses -> new stage.
export const STATUS_TO_STAGE = {
  Submitted: 'Submitted',
  'Under Review': 'Under Review',
  'Document Verification': 'Document Verification',
  'Interview Scheduled': 'Counsellor Call',
  Accepted: 'Offer Received',
  Enrolled: 'Admission Confirmed',
  Rejected: 'Rejected',
};

export const STAGE_MESSAGES = {
  Submitted: ['Application Submitted', 'Your application has been successfully submitted.'],
  'Under Review': ['Application Under Review', 'Your application is now under review by the admission team.'],
  'Document Verification': ['Document Verification', 'Your documents are being verified by the university.'],
  'Counsellor Call': ['Counsellor Call', 'Our counsellor will connect with you soon.'],
  'University Review': ['University Review', 'The university is reviewing your application.'],
  'Offer Received': ['Offer Received', 'Congratulations! You have received an admission offer.'],
  'Offer Accepted': ['Offer Accepted', 'You accepted the admission offer. Pay the seat-confirmation fee to secure your seat.'],
  'Admission Confirmed': ['Admission Confirmed', 'Your seat is confirmed. Welcome aboard!'],
  Rejected: ['Application Not Successful', 'Unfortunately the university could not offer you admission this time.'],
};

// --- documents -------------------------------------------------------------
const IMG = ['image/jpeg', 'image/png'];
const PDF_IMG = ['application/pdf', 'image/jpeg', 'image/png'];

export const DOCUMENT_TYPES = [
  { key: 'photo', label: 'Passport Size Photograph', hint: 'Recent passport size photograph', accept: IMG, maxMB: 2, formats: 'JPG, PNG (Max 2MB)', required: true },
  { key: 'id_proof', label: 'Valid ID Proof', hint: 'Aadhar Card / Passport / PAN Card', accept: PDF_IMG, maxMB: 5, formats: 'PDF, JPG, PNG (Max 5MB)', required: true },
  { key: 'marksheet_10', label: '10th Marksheet', hint: 'Scanned copy of 10th marksheet', accept: PDF_IMG, maxMB: 5, formats: 'PDF, JPG, PNG (Max 5MB)', required: true },
  { key: 'marksheet_12', label: '12th Marksheet', hint: 'Scanned copy of 12th marksheet', accept: PDF_IMG, maxMB: 5, formats: 'PDF, JPG, PNG (Max 5MB)', required: true },
  { key: 'graduation_marksheet', label: 'Graduation Marksheet', hint: 'For PG courses only', accept: PDF_IMG, maxMB: 5, formats: 'PDF, JPG, PNG (Max 5MB)', required: 'pg' },
  { key: 'entrance_scorecard', label: 'Entrance Exam Scorecard', hint: 'JEE / NEET / CUET / Other', accept: PDF_IMG, maxMB: 5, formats: 'PDF, JPG, PNG (Max 5MB)', required: false },
  { key: 'other', label: 'Other Documents (Optional)', hint: 'Any other relevant document', accept: PDF_IMG, maxMB: 5, formats: 'PDF, JPG, PNG (Max 5MB)', required: false },
];

export const documentType = (key) => DOCUMENT_TYPES.find((d) => d.key === key);

export const isPgCourse = (course) => course?.level === 'PG' || /^(m\.|mba|mca|pgdm|ma\b|msc)/i.test(course?.name || '');

export const requiredDocumentKeys = (course) =>
  DOCUMENT_TYPES.filter((d) => d.required === true || (d.required === 'pg' && isPgCourse(course))).map((d) => d.key);

// --- coupons (server-side so a client can't invent discounts) ----------------
export const COUPONS = {
  EARLYBIRD: { label: 'Early Bird Offer', type: 'flat', value: 7500 },
  WELCOME5: { label: 'Welcome Offer (5%)', type: 'percent', value: 5, cap: 25000 },
};

export function couponDiscount(code, amount) {
  const c = COUPONS[String(code || '').trim().toUpperCase()];
  if (!c) return null;
  const raw = c.type === 'percent' ? Math.round((amount * c.value) / 100) : c.value;
  return { code: String(code).trim().toUpperCase(), label: c.label, amount: Math.min(raw, c.cap || raw, amount) };
}

// --- offer, scholarship, instalments ----------------------------------------
const SCHOLARSHIP_TIERS = [
  { min: 90, pct: 15 },
  { min: 80, pct: 7.5 },
  { min: 70, pct: 5 },
];
const INSTALLMENT_SPLIT = [0.2, 0.3, 0.3, 0.2];
const OFFER_VALIDITY_DAYS = 14;

const addDays = (date, days) => new Date(new Date(date).getTime() + days * 86400000);
const round = (n) => Math.round(Number(n) || 0);

export function buildOffer({ application, college, offering }) {
  const academic = application.academicDetails || {};
  const tuition = round(offering?.totalFee || college?.topCourseFee || 0);
  const pg = isPgCourse(offering?.course || application.course);
  const usesGraduation = pg && academic.graduationPercentage != null;
  const percentage = Number((usesGraduation ? academic.graduationPercentage : academic.percentage12) ?? 0);

  const tier = SCHOLARSHIP_TIERS.find((t) => percentage >= t.min);
  const scholarship = tier && tuition
    ? {
        name: 'Merit Scholarship', status: 'Approved', discountPct: tier.pct,
        amount: round((tuition * tier.pct) / 100),
        criteria: { label: usesGraduation ? 'Graduation percentage' : '12th percentage', value: percentage, required: tier.min },
      }
    : null;

  const afterScholarship = tuition - (scholarship?.amount || 0);
  const coupon = application.couponCode ? couponDiscount(application.couponCode, afterScholarship) : null;
  const netFee = Math.max(0, afterScholarship - (coupon?.amount || 0));

  const offeredAt = new Date();
  const validTill = addDays(offeredAt, OFFER_VALIDITY_DAYS);

  // Instalments over the *net* fee; the last one absorbs rounding.
  let allocated = 0;
  const installments = INSTALLMENT_SPLIT.map((share, i) => {
    const last = i === INSTALLMENT_SPLIT.length - 1;
    const amount = last ? netFee - allocated : round(netFee * share);
    allocated += amount;
    return { no: i + 1, amount, dueDate: addDays(validTill, i * 60).toISOString() };
  });

  const slug = String(college?.slug || 'EDU').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return {
    type: 'Conditional Offer',
    offeredAt: offeredAt.toISOString(),
    validTill: validTill.toISOString(),
    letterNumber: `${slug}/${offeredAt.getFullYear()}/${String(application.id).padStart(5, '0')}`,
    session: application.courseDetails?.session || `${offeredAt.getFullYear()}-${String(offeredAt.getFullYear() + 1).slice(2)}`,
    program: offering?.course?.name || application.course?.name || 'Programme',
    tuitionFee: tuition,
    feeBreakup: [{ label: 'Tuition Fees', amount: tuition }],
    scholarship,
    coupon,
    netFee,
    installments,
    accepted: false,
    acceptedAt: null,
  };
}

// Totals + per-instalment status from the successful payments so far.
export function paymentSummary(offer, payments = []) {
  if (!offer) return null;
  const paid = payments.filter((p) => p.status === 'Success').reduce((s, p) => s + Number(p.amount), 0);
  const due = Math.max(0, offer.netFee - paid);
  let cumulative = 0;
  let nextAssigned = false;
  let next = null;
  const installments = offer.installments.map((i) => {
    cumulative += i.amount;
    let status;
    if (paid >= cumulative) status = 'Paid';
    else if (!nextAssigned) {
      status = 'Due';
      nextAssigned = true;
      next = { ...i, payable: cumulative - paid };
    } else status = 'Upcoming';
    return { ...i, status };
  });
  return {
    totalFee: offer.tuitionFee,
    scholarship: offer.scholarship?.amount || 0,
    couponDiscount: offer.coupon?.amount || 0,
    netFee: offer.netFee,
    paid, due,
    percentPaid: offer.netFee ? Math.min(100, Math.round((paid / offer.netFee) * 100)) : 0,
    installments,
    nextInstallment: next,
    fullyPaid: due === 0,
  };
}

export const addTimeline = (application, stage, extra = {}) => {
  const [title, message] = STAGE_MESSAGES[stage] || [stage, ''];
  return [...(application.timeline || []), { stage, title, message, at: new Date().toISOString(), ...extra }];
};
