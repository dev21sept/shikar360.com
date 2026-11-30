// Multi-step admission flow: draft -> documents -> submit -> tracking -> offer -> payment.
import fs from 'fs';
import { Application, ApplicationPayment, College, CollegeCourse, Course } from '../models/index.js';
import {
  DOCUMENT_TYPES, STAGE_TO_STATUS, STAGE_MESSAGES, documentType, isPgCourse, requiredDocumentKeys,
  buildOffer, paymentSummary, addTimeline, couponDiscount,
} from '../services/applicationFlow.js';
import { saveDocument, removeDocument, documentPath, safeDisplayName } from '../services/documents.js';
import { notifyStudent } from '../services/notifier.js';
import { charge, newReceiptNumber } from '../services/paymentGateway.js';
import { loadPermissions } from '../middleware/auth.js';

const STAFF_ROLES = ['admin', 'super_admin', 'counsellor', 'college_rep'];
const isProd = () => process.env.NODE_ENV === 'production';

// ---------------------------------------------------------------- helpers
const str = (v, max = 120) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const num = (v) => (v === '' || v == null ? NaN : Number(v));

const includeFor = [
  { model: College, as: 'college', attributes: ['id', 'name', 'slug', 'city', 'state', 'logoUrl', 'website', 'phone', 'topCourseFee'] },
  { model: Course, as: 'course', attributes: ['id', 'name', 'level', 'eligibility'] },
  { model: ApplicationPayment, as: 'payments' },
];

const loadApplication = (id) =>
  Application.findByPk(id, { include: includeFor, order: [[{ model: ApplicationPayment, as: 'payments' }, 'createdAt', 'DESC']] });

const isStaff = (user) => STAFF_ROLES.includes(user.role);
const staffCanAccess = (user, application) =>
  isStaff(user) && !(user.role === 'college_rep' && Number(user.tenantId) !== Number(application.collegeId));

// Owner (student), or staff who hold the 'applications.view' permission (college reps only for their own college).
const canView = async (user, application) => {
  if (application.studentUserId === user.id) return true;
  const perms = await loadPermissions(user.id);
  if (!(perms.has('*') || perms.has('applications.view'))) return false;
  return !(user.role === 'college_rep' && Number(user.tenantId) !== Number(application.collegeId));
};

async function courseOptionsFor(collegeId) {
  const rows = await CollegeCourse.findAll({ where: { collegeId }, include: [{ model: Course, as: 'course' }] });
  return rows.map((r) => ({
    collegeCourseId: r.id, courseId: r.courseId, name: r.course?.name, level: r.course?.level,
    duration: r.duration, mode: r.mode, totalFee: Number(r.totalFee) || 0, eligibility: r.eligibility || r.course?.eligibility || null,
  }));
}

// Never expose server file paths or other internals.
async function present(application, { withOptions = false } = {}) {
  const json = application.toJSON();
  const docs = {};
  for (const [key, d] of Object.entries(json.documents || {})) {
    docs[key] = { fileName: d.displayName, size: d.size, mimeType: d.mimeType, status: d.status, remarks: d.remarks || null, uploadedAt: d.uploadedAt };
  }
  json.documents = docs;
  const pg = isPgCourse(json.course);
  json.documentTypes = DOCUMENT_TYPES.map((d) => ({
    key: d.key, label: d.label, hint: d.hint, formats: d.formats, maxMB: d.maxMB, accept: d.accept,
    required: d.required === true || (d.required === 'pg' && pg),
  }));
  json.payments = (json.payments || []).map((p) => ({
    id: p.id, transactionId: p.transactionId, receiptNumber: p.receiptNumber, amount: Number(p.amount), method: p.method,
    instrument: p.instrument, status: p.status, installmentNo: p.installmentNo, paidAt: p.paidAt, createdAt: p.createdAt, failureReason: p.failureReason,
  }));
  json.paymentSummary = paymentSummary(json.offer, json.payments);
  if (withOptions) json.courseOptions = await courseOptionsFor(json.collegeId);
  return json;
}

// ------------------------------------------------------------- validation
function validatePersonal(d = {}) {
  const e = {};
  const out = {
    fullName: str(d.fullName, 100), mobile: str(d.mobile, 15).replace(/\D/g, '').slice(-10), email: str(d.email, 120).toLowerCase(),
    dob: str(d.dob, 10), gender: str(d.gender, 10), category: str(d.category, 20), state: str(d.state, 60), city: str(d.city, 60),
    pincode: str(d.pincode, 6), country: str(d.country, 40) || 'India',
  };
  if (out.fullName.length < 2) e.fullName = 'Enter your full name';
  if (!/^[6-9]\d{9}$/.test(out.mobile)) e.mobile = 'Enter a valid 10-digit mobile number';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) e.email = 'Enter a valid email address';
  const dob = new Date(out.dob);
  const age = (Date.now() - dob.getTime()) / (365.25 * 86400000);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.dob) || Number.isNaN(dob.getTime()) || age < 14 || age > 70) e.dob = 'Enter a valid date of birth';
  if (!['Male', 'Female', 'Other'].includes(out.gender)) e.gender = 'Select gender';
  if (!['General', 'OBC', 'SC', 'ST', 'EWS'].includes(out.category)) e.category = 'Select category';
  if (!out.state) e.state = 'Select your state';
  if (!out.city) e.city = 'Enter your city';
  if (out.pincode && !/^\d{6}$/.test(out.pincode)) e.pincode = 'Pincode must be 6 digits';
  return { value: out, errors: e };
}

function validateAcademic(d = {}, pg) {
  const e = {};
  const thisYear = new Date().getFullYear();
  const pct = (v) => { const n = num(v); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : NaN; };
  const out = {
    board10: str(d.board10, 60), percentage10: pct(d.percentage10),
    board12: str(d.board12, 60), percentage12: pct(d.percentage12), passingYear12: num(d.passingYear12),
    stream12: str(d.stream12, 40),
    entranceExam: str(d.entranceExam, 40), entranceScore: str(d.entranceScore, 20),
  };
  if (!out.board10) e.board10 = 'Enter 10th board';
  if (Number.isNaN(out.percentage10)) e.percentage10 = 'Enter percentage (0-100)';
  if (!out.board12) e.board12 = 'Enter 12th board';
  if (Number.isNaN(out.percentage12)) e.percentage12 = 'Enter percentage (0-100)';
  if (!(out.passingYear12 >= 1990 && out.passingYear12 <= thisYear + 1)) e.passingYear12 = 'Enter a valid passing year';
  // Always keep graduation details if given: the course (and so PG or not) may only be chosen in a later step.
  out.graduationDegree = str(d.graduationDegree, 80);
  out.graduationPercentage = pct(d.graduationPercentage);
  out.graduationYear = num(d.graduationYear);
  if (pg) {
    if (!out.graduationDegree) e.graduationDegree = 'Enter your graduation degree';
    if (Number.isNaN(out.graduationPercentage)) e.graduationPercentage = 'Enter graduation percentage';
    if (!(out.graduationYear >= 1990 && out.graduationYear <= thisYear + 1)) e.graduationYear = 'Enter a valid year';
  }
  // JSON can't hold NaN
  Object.keys(out).forEach((k) => { if (typeof out[k] === 'number' && Number.isNaN(out[k])) out[k] = null; });
  return { value: out, errors: e };
}

async function validateCourse(d = {}, application) {
  const e = {};
  const offering = await CollegeCourse.findOne({
    where: { id: Number(d.collegeCourseId) || 0, collegeId: application.collegeId },
    include: [{ model: Course, as: 'course' }],
  });
  if (!offering) e.collegeCourseId = 'Select a course offered by this college';
  const modes = ['Full Time', 'Part Time', 'Online', 'Distance'];
  const studyMode = modes.includes(d.studyMode) ? d.studyMode : offering?.mode || 'Full Time';
  const year = new Date().getFullYear();
  const value = {
    collegeCourseId: offering?.id, specialization: str(d.specialization, 80), studyMode,
    session: str(d.session, 12) || `${year}-${String(year + 1).slice(2)}`,
    feeSnapshot: offering ? { totalFee: Number(offering.totalFee) || 0, duration: offering.duration, mode: offering.mode } : null,
  };
  return { value, errors: e, offering };
}

const fail = (res, errors, message = 'Please fix the highlighted fields') => res.status(400).json({ success: false, message, errors });

// ------------------------------------------------------------------ draft
export const getApplication = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || !(await canView(req.user, application))) return res.status(404).json({ success: false, message: 'Application not found' });
    return res.json({ success: true, application: await present(application, { withOptions: application.isDraft }) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch application' });
  }
};

export const saveDraft = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id) return res.status(404).json({ success: false, message: 'Application not found' });
    if (!application.isDraft) return res.status(409).json({ success: false, message: 'This application has already been submitted' });

    const step = Number(req.body.step);
    const partial = !!req.body.partial;      // "Save & continue later": store without validating
    const data = req.body.data || {};
    const patch = {};
    const pg = isPgCourse(application.course);

    if (step === 1) {
      const { value, errors } = validatePersonal(data);
      if (!partial && Object.keys(errors).length) return fail(res, errors);
      patch.personalDetails = value;
    } else if (step === 2) {
      const { value, errors } = validateAcademic(data, pg);
      if (!partial && Object.keys(errors).length) return fail(res, errors);
      patch.academicDetails = value;
    } else if (step === 3) {
      const { value, errors, offering } = await validateCourse(data, application);
      if (!partial && Object.keys(errors).length) return fail(res, errors);
      if (offering) patch.courseId = offering.courseId;
      patch.courseDetails = value;
    } else if (step !== 4) {
      return res.status(400).json({ success: false, message: 'Invalid step' });
    }
    if (!partial) patch.currentStep = Math.max(application.currentStep || 1, Math.min(step + 1, 5));

    await application.update(patch);
    return res.json({ success: true, application: await present(await loadApplication(application.id), { withOptions: true }) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save application' });
  }
};

// -------------------------------------------------------------- documents
export const uploadDocument = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id) return res.status(404).json({ success: false, message: 'Application not found' });
    const { key, fileName, mimeType, data } = req.body || {};
    const type = documentType(key);
    if (!type) return res.status(400).json({ success: false, message: 'Unknown document type' });
    if (application.stage === 'Rejected') return res.status(409).json({ success: false, message: 'This application is closed' });

    const existing = (application.documents || {})[key];
    // After submission a student may only (re)upload documents that are missing or were rejected.
    if (!application.isDraft && existing && !['Rejected', 'Missing'].includes(existing.status)) {
      return res.status(409).json({ success: false, message: 'This document is already submitted' });
    }

    const saved = await saveDocument({ applicationId: application.id, key, mimeType, data, accept: type.accept, maxBytes: type.maxMB * 1024 * 1024 });
    if (saved.error) return res.status(400).json({ success: false, message: saved.error });

    const documents = {
      ...(application.documents || {}),
      [key]: {
        storedName: saved.fileName, displayName: safeDisplayName(fileName), size: saved.size, mimeType,
        status: application.isDraft ? 'Uploaded' : 'Under Review', uploadedAt: new Date().toISOString(), remarks: null,
      },
    };
    await application.update({ documents });
    return res.json({ success: true, application: await present(await loadApplication(application.id), { withOptions: application.isDraft }) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to upload document' });
  }
};

export const deleteDocument = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id) return res.status(404).json({ success: false, message: 'Application not found' });
    if (!application.isDraft) return res.status(409).json({ success: false, message: 'Documents cannot be removed after submission' });
    const { key } = req.params;
    const existing = (application.documents || {})[key];
    if (existing) {
      await removeDocument(application.id, existing.storedName);
      const documents = { ...application.documents };
      delete documents[key];
      await application.update({ documents });
    }
    return res.json({ success: true, application: await present(await loadApplication(application.id), { withOptions: true }) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to remove document' });
  }
};

export const downloadDocument = async (req, res) => {
  try {
    const application = await Application.findByPk(req.params.id);
    if (!application || !(await canView(req.user, application))) return res.status(404).json({ success: false, message: 'Not found' });
    const doc = (application.documents || {})[req.params.key];
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });
    const file = documentPath(application.id, doc.storedName);
    if (!fs.existsSync(file)) return res.status(404).json({ success: false, message: 'File missing' });
    res.set({
      'Content-Type': doc.mimeType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `inline; filename="${safeDisplayName(doc.displayName).replace(/"/g, '')}"`,
    });
    return fs.createReadStream(file).pipe(res);
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to read document' });
  }
};

// Staff: verify / reject a document.
export const setDocumentStatus = async (req, res) => {
  try {
    const application = await Application.findByPk(req.params.id);
    if (!application || !staffCanAccess(req.user, application)) return res.status(404).json({ success: false, message: 'Application not found' });
    const { status, remarks } = req.body || {};
    if (!['Verified', 'Rejected', 'Under Review', 'Missing'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });
    const doc = (application.documents || {})[req.params.key];
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });
    await application.update({ documents: { ...application.documents, [req.params.key]: { ...doc, status, remarks: str(remarks, 200) || null } } });
    if (status === 'Rejected' || status === 'Missing') {
      await notifyStudent(application.studentUserId, {
        title: 'Document needs attention',
        message: `${documentType(req.params.key)?.label || 'A document'} could not be accepted${remarks ? `: ${str(remarks, 120)}` : ''}. Please upload it again.`,
        link: `/my/applications/${application.id}`,
      });
    }
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update document' });
  }
};

// ------------------------------------------------------------------ coupon
export const applyCoupon = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id) return res.status(404).json({ success: false, message: 'Application not found' });
    if (application.offer) return res.status(409).json({ success: false, message: 'Coupons can only be applied before an offer is issued' });
    const code = str(req.body.code, 30).toUpperCase();
    if (!code) {
      await application.update({ couponCode: null });
      return res.json({ success: true, coupon: null });
    }
    const fee = application.courseDetails?.feeSnapshot?.totalFee || 0;
    const coupon = couponDiscount(code, fee);
    if (!coupon) return res.status(400).json({ success: false, message: 'Invalid coupon code' });
    await application.update({ couponCode: code });
    return res.json({ success: true, coupon });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to apply coupon' });
  }
};

// ------------------------------------------------------------------ submit
export const submitApplication = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id) return res.status(404).json({ success: false, message: 'Application not found' });
    if (!application.isDraft) return res.status(409).json({ success: false, message: 'Application already submitted' });

    const pg = isPgCourse(application.course);
    const problems = [];
    if (Object.keys(validatePersonal(application.personalDetails).errors).length) problems.push('Personal details are incomplete');
    if (Object.keys(validateAcademic(application.academicDetails, pg).errors).length) problems.push('Academic details are incomplete');
    if (!application.courseDetails?.collegeCourseId) problems.push('Select your course');
    const docs = application.documents || {};
    const missing = requiredDocumentKeys(application.course).filter((k) => !docs[k]);
    if (missing.length) problems.push(`Upload required documents: ${missing.map((k) => documentType(k).label).join(', ')}`);
    if (!req.body.declaration) problems.push('Please accept the declaration');
    if (problems.length) return res.status(400).json({ success: false, message: problems[0], problems });

    await application.update({
      isDraft: false, declarationAccepted: true, submittedAt: new Date(), stage: 'Submitted', status: 'Submitted',
      currentStep: 5, timeline: addTimeline(application, 'Submitted'),
    });
    await notifyStudent(application.studentUserId, {
      title: 'Application Submitted',
      message: `Your application ${application.applicationNumber} to ${application.college?.name} has been submitted.`,
      link: `/my/applications/${application.id}`,
    });
    return res.json({ success: true, application: await present(await loadApplication(application.id)) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to submit application' });
  }
};

// -------------------------------------------------- stage changes & offers
// Shared by staff status updates and the demo "advance" helper.
export async function advanceApplication(application, stage, { remarks } = {}) {
  const patch = {
    stage,
    status: STAGE_TO_STATUS[stage] || application.status,
    timeline: addTimeline(application, stage),
  };
  if (remarks != null) patch.remarks = remarks;

  if (stage === 'Document Verification') {
    const docs = { ...(application.documents || {}) };
    Object.keys(docs).forEach((k) => { if (docs[k].status === 'Uploaded') docs[k] = { ...docs[k], status: 'Under Review' }; });
    patch.documents = docs;
  }

  if (stage === 'Offer Received' && !application.offer) {
    const offering = application.courseDetails?.collegeCourseId
      ? await CollegeCourse.findByPk(application.courseDetails.collegeCourseId, { include: [{ model: Course, as: 'course' }] })
      : await CollegeCourse.findOne({ where: { collegeId: application.collegeId, courseId: application.courseId }, include: [{ model: Course, as: 'course' }] });
    patch.offer = buildOffer({ application, college: application.college, offering });
  }

  if (stage === 'Admission Confirmed' && application.offer && !application.offer.rollNumber) {
    const prefix = String(application.offer.letterNumber || 'EDU').split('/')[0];
    patch.offer = {
      ...application.offer,
      rollNumber: `${prefix}/${new Date().getFullYear()}/${String(application.id).padStart(5, '0')}`,
      confirmedAt: new Date().toISOString(),
    };
  }

  await application.update(patch);

  const [title, message] = STAGE_MESSAGES[stage] || ['Application Updated', `Your application is now "${stage}".`];
  await notifyStudent(application.studentUserId, {
    title,
    message: `${message} (${application.applicationNumber}, ${application.college?.name || 'college'})`,
    link: stage === 'Offer Received' ? `/my/applications/${application.id}/admission` : `/my/applications/${application.id}`,
  });
  return application;
}

// Staff: issue an offer explicitly (same result as moving the application to "Offer Received").
export const issueOffer = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || !staffCanAccess(req.user, application) || application.isDraft) return res.status(404).json({ success: false, message: 'Application not found' });
    if (application.offer) return res.status(409).json({ success: false, message: 'An offer has already been issued' });
    await advanceApplication(application, 'Offer Received');
    return res.json({ success: true, application: await present(await loadApplication(application.id)) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to issue offer' });
  }
};

export const acceptOffer = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id) return res.status(404).json({ success: false, message: 'Application not found' });
    const offer = application.offer;
    if (!offer || application.stage !== 'Offer Received') return res.status(409).json({ success: false, message: 'There is no open offer to accept' });
    if (new Date(offer.validTill) < new Date()) return res.status(409).json({ success: false, message: 'This offer has expired. Please contact the admissions team.' });
    await application.update({ offer: { ...offer, accepted: true, acceptedAt: new Date().toISOString() } });
    await advanceApplication(await loadApplication(application.id), 'Offer Accepted');
    return res.json({ success: true, application: await present(await loadApplication(application.id)) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to accept offer' });
  }
};

// Development helper: lets a student walk their own application through the stages without staff.
export const demoAdvance = async (req, res) => {
  try {
    if (isProd()) return res.status(404).json({ success: false, message: 'Not found' });
    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id || application.isDraft) return res.status(404).json({ success: false, message: 'Application not found' });
    const order = ['Submitted', 'Under Review', 'Document Verification', 'Counsellor Call', 'University Review', 'Offer Received'];
    const idx = order.indexOf(application.stage);
    if (idx === -1 || idx === order.length - 1) return res.status(409).json({ success: false, message: 'Nothing further to advance' });
    const next = order[idx + 1];
    await advanceApplication(application, next);
    if (next === 'Counsellor Call') {
      const fresh = await loadApplication(application.id);
      const docs = { ...(fresh.documents || {}) };
      Object.keys(docs).forEach((k) => { docs[k] = { ...docs[k], status: 'Verified' }; });
      await fresh.update({ documents: docs });
    }
    return res.json({ success: true, application: await present(await loadApplication(application.id)) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to advance application' });
  }
};

// ---------------------------------------------------------------- payments
const processing = new Set();

export const listPayments = async (req, res) => {
  try {
    const application = await loadApplication(req.params.id);
    if (!application || !(await canView(req.user, application))) return res.status(404).json({ success: false, message: 'Application not found' });
    const presented = await present(application);
    return res.json({ success: true, payments: presented.payments, summary: presented.paymentSummary, offer: presented.offer });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch payments' });
  }
};

export const makePayment = async (req, res) => {
  const lockKey = Number(req.params.id);
  try {
    if (processing.has(lockKey)) return res.status(409).json({ success: false, message: 'A payment is already being processed for this application' });
    processing.add(lockKey);

    const application = await loadApplication(req.params.id);
    if (!application || application.studentUserId !== req.user.id) return res.status(404).json({ success: false, message: 'Application not found' });

    const { option, method, details, idempotencyKey } = req.body || {};
    const key = str(idempotencyKey, 64);
    if (key) {
      const previous = (application.payments || []).find((p) => p.idempotencyKey === key);
      if (previous) {
        const presented = await present(application);
        return res.json({ success: previous.status === 'Success', duplicate: true, payment: presented.payments.find((p) => p.id === previous.id), summary: presented.paymentSummary });
      }
    }

    const offer = application.offer;
    if (!offer?.accepted || !['Offer Accepted', 'Admission Confirmed'].includes(application.stage)) {
      return res.status(409).json({ success: false, message: 'Accept your admission offer before making a payment' });
    }
    const summary = paymentSummary(offer, application.payments);
    if (summary.fullyPaid) return res.status(409).json({ success: false, message: 'Your fee is already paid in full' });
    if (!['full', 'installment'].includes(option)) return res.status(400).json({ success: false, message: 'Choose a payment option' });

    // The server decides the amount - a client-supplied amount is never trusted.
    const amount = option === 'full' ? summary.due : summary.nextInstallment.payable;
    const installmentNo = option === 'installment' ? summary.nextInstallment.no : null;

    const result = charge({ method, details });
    if (result.error) return res.status(400).json({ success: false, message: result.error });

    const base = { applicationId: application.id, amount, method, installmentNo, instrument: result.instrument, idempotencyKey: key || null };
    if (!result.ok) {
      await ApplicationPayment.create({ ...base, status: 'Failed', failureReason: result.failureReason });
      return res.status(402).json({ success: false, message: result.failureReason || 'Payment failed' });
    }

    const payment = await ApplicationPayment.create({
      ...base, status: 'Success', transactionId: result.transactionId, receiptNumber: newReceiptNumber(), paidAt: new Date(),
    });

    const fresh = await loadApplication(application.id);
    const after = paymentSummary(fresh.offer, fresh.payments);
    const firstInstallment = fresh.offer.installments[0].amount;
    if (fresh.stage === 'Offer Accepted' && after.paid >= firstInstallment) {
      await advanceApplication(fresh, 'Admission Confirmed');
    }
    await notifyStudent(application.studentUserId, {
      title: 'Payment Received',
      message: `We received ₹${Number(amount).toLocaleString('en-IN')} (receipt ${payment.receiptNumber}) for ${application.college?.name}.${after.fullyPaid ? ' Your fee is paid in full.' : ''}`,
      type: 'payment',
      link: `/my/applications/${application.id}/admission`,
    });

    const presented = await present(await loadApplication(application.id));
    return res.json({ success: true, payment: presented.payments.find((p) => p.id === payment.id), summary: presented.paymentSummary, application: presented });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Payment could not be processed' });
  } finally {
    processing.delete(lockKey);
  }
};

// All payments of the logged-in student (for the Payments page).
export const myPayments = async (req, res) => {
  try {
    const apps = await Application.findAll({
      where: { studentUserId: req.user.id },
      include: [{ model: College, as: 'college', attributes: ['id', 'name'] }, { model: ApplicationPayment, as: 'payments' }],
    });
    const payments = apps.flatMap((a) => a.payments.map((p) => ({
      id: p.id, applicationId: a.id, applicationNumber: a.applicationNumber, college: a.college?.name,
      amount: Number(p.amount), method: p.method, instrument: p.instrument, status: p.status, receiptNumber: p.receiptNumber,
      transactionId: p.transactionId, paidAt: p.paidAt, createdAt: p.createdAt,
    })));
    payments.sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
    return res.json({ success: true, payments });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch payments' });
  }
};
