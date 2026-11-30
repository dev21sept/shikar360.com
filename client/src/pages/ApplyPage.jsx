import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Check, ChevronRight, ArrowLeft, ArrowRight, Lock, ShieldCheck, Headset, Phone, UploadCloud, Trash2, FileText, Pencil, User, GraduationCap,
  Wallet, FolderOpen, Info, Loader2, CheckCircle2,
} from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import AuthModal from '../components/AuthModal';
import CounsellingModal from '../components/CounsellingModal';
import { CollegeLogo } from '../components/TopColleges';
import { Toast } from '../components/student/parts';
import { useAuth } from '../context/AuthContext';
import {
  getCollegeBySlug, startApplication, getApplication, saveApplicationStep, uploadApplicationDocument, deleteApplicationDocument,
  applyApplicationCoupon, submitApplicationFinal, fetchApplicationDocumentBlob,
} from '../services/api';
import { BRAND } from '../config/brand';
import { formatINR } from '../utils/college';
import { INDIAN_STATES, readFileAsBase64, docTone } from '../utils/admission';

const STEPS = [
  { n: 1, label: 'Personal Details', icon: User },
  { n: 2, label: 'Academic Details', icon: GraduationCap },
  { n: 3, label: 'Course & Fees', icon: Wallet },
  { n: 4, label: 'Documents Upload', icon: FolderOpen },
  { n: 5, label: 'Review & Submit', icon: FileText },
];

const inputCls = (err) => `w-full px-3 py-2.5 border rounded-md text-[13px] bg-white placeholder-slate-400 focus:outline-hidden focus:border-[#0b4bd6] ${err ? 'border-rose-400' : 'border-slate-300'}`;

function Field({ label, required, error, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-[12px] font-semibold text-slate-700 mb-1">{label}{required && <span className="text-rose-500"> *</span>}</span>
      {children}
      {hint && !error && <span className="block text-[10.5px] text-slate-400 mt-1">{hint}</span>}
      {error && <span className="block text-[11px] font-semibold text-rose-600 mt-1">{error}</span>}
    </label>
  );
}

export default function ApplyPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading, setAuthModalOpen } = useAuth();

  const [college, setCollege] = useState(null);
  const [app, setApp] = useState(null);
  const [step, setStep] = useState(1);
  const [booting, setBooting] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState({ message: '', tone: 'error' });

  const [personal, setPersonal] = useState({});
  const [academic, setAcademic] = useState({});
  const [course, setCourse] = useState({ collegeCourseId: '', specialization: '', studyMode: '', session: '' });
  const [declaration, setDeclaration] = useState(false);
  const [coupon, setCoupon] = useState({ code: '', applied: null, error: '' });
  const [uploading, setUploading] = useState({});
  const [previews, setPreviews] = useState({});
  const fileInputs = useRef({});

  const say = (message, tone = 'error') => setBanner({ message, tone });

  // --- load college, then start / resume the draft once the student is logged in
  useEffect(() => {
    getCollegeBySlug(slug).then((res) => setCollege(res?.college || null));
  }, [slug]);

  useEffect(() => {
    if (authLoading || !user || !college) { if (!authLoading) setBooting(false); return undefined; }
    let alive = true;
    (async () => {
      const res = await startApplication(college.id, params.get('course') || undefined);
      if (!alive) return;
      if (!res?.success) { say(res?.message || 'Could not start your application'); setBooting(false); return; }
      const full = await getApplication(res.application.id);
      if (!alive) return;
      if (full?.success) hydrate(full.application, params.get('course'));
      setBooting(false);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, college]);

  const hydrate = (a, courseIdParam) => {
    setApp(a);
    setPersonal(a.personalDetails || {});
    setAcademic(a.academicDetails || {});
    const opts = a.courseOptions || [];
    const saved = a.courseDetails || {};
    const pick = opts.find((o) => o.collegeCourseId === saved.collegeCourseId)
      || opts.find((o) => String(o.courseId) === String(courseIdParam || a.courseId))
      || opts[0];
    setCourse({
      collegeCourseId: pick?.collegeCourseId || '',
      specialization: saved.specialization || '',
      studyMode: saved.studyMode || pick?.mode || 'Full Time',
      session: saved.session || `${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(2)}`,
    });
    if (a.offer || !a.isDraft) { navigate(`/my/applications/${a.id}`, { replace: true }); return; }
    setStep(Math.min(Math.max(a.currentStep || 1, 1), 5));
    if (a.couponCode) setCoupon((c) => ({ ...c, code: a.couponCode }));
  };

  // Image previews for uploaded documents (files are served only to the logged-in owner).
  const docsKey = JSON.stringify(Object.entries(app?.documents || {}).map(([k, d]) => [k, d.uploadedAt]));
  useEffect(() => {
    if (!app) return undefined;
    let alive = true;
    const urls = [];
    (async () => {
      const next = {};
      for (const [key, d] of Object.entries(app.documents || {})) {
        if (d.mimeType?.startsWith('image/')) {
          const blob = await fetchApplicationDocumentBlob(app.id, key);
          if (blob) { const u = URL.createObjectURL(blob); urls.push(u); next[key] = u; }
        }
      }
      if (alive) setPreviews(next);
    })();
    return () => { alive = false; urls.forEach((u) => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docsKey]);

  const options = app?.courseOptions || [];
  const selectedOption = useMemo(() => options.find((o) => o.collegeCourseId === Number(course.collegeCourseId)) || null, [options, course.collegeCourseId]);
  const isPg = (selectedOption?.level || app?.course?.level) === 'PG' || /^(m\.|mba|mca|pgdm|ma\b|msc)/i.test(selectedOption?.name || '');

  // --- step actions
  const saveStep = async (n, data, { partial = false, then } = {}) => {
    setSaving(true); setErrors({}); say('');
    const res = await saveApplicationStep(app.id, n, data, partial);
    setSaving(false);
    if (!res?.success) {
      setErrors(res?.errors || {});
      say(res?.message || 'Could not save. Please try again.');
      return false;
    }
    setApp(res.application);
    then?.(res.application);
    return true;
  };

  const next = async () => {
    if (step === 1) { if (await saveStep(1, personal)) setStep(2); }
    else if (step === 2) { if (await saveStep(2, academic)) setStep(3); }
    else if (step === 3) {
      const ok = await saveStep(3, course);
      if (!ok) return;
      if (isPg && !(academic.graduationDegree && academic.graduationPercentage)) {
        say('This is a PG course — please add your graduation details.');
        setStep(2);
        return;
      }
      setStep(4);
    } else if (step === 4) {
      const missing = (app.documentTypes || []).filter((d) => d.required && !app.documents?.[d.key]);
      if (missing.length) { say(`Please upload: ${missing.map((d) => d.label).join(', ')}`); return; }
      say(''); setStep(5);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const back = () => { say(''); setErrors({}); setStep((s) => Math.max(1, s - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const saveLater = async () => {
    const payload = { 1: personal, 2: academic, 3: course }[step];
    if (payload) await saveStep(step, payload, { partial: true });
    navigate('/my/applications');
  };

  const onFile = async (type, file) => {
    if (!file) return;
    if (!type.accept.includes(file.type)) { say(`${type.label}: only ${type.formats.split('(')[0].trim()} files are allowed.`); return; }
    if (file.size > type.maxMB * 1024 * 1024) { say(`${type.label}: file is larger than ${type.maxMB}MB.`); return; }
    say('');
    setUploading((u) => ({ ...u, [type.key]: true }));
    try {
      const data = await readFileAsBase64(file);
      const res = await uploadApplicationDocument(app.id, { key: type.key, fileName: file.name, mimeType: file.type, data });
      if (res?.success) setApp(res.application); else say(res?.message || 'Upload failed');
    } catch { say('Could not read that file.'); }
    setUploading((u) => ({ ...u, [type.key]: false }));
  };

  const removeDoc = async (key) => {
    const res = await deleteApplicationDocument(app.id, key);
    if (res?.success) setApp(res.application); else say(res?.message || 'Could not remove the document');
  };

  const applyCode = async () => {
    const res = await applyApplicationCoupon(app.id, coupon.code);
    if (res?.success) setCoupon({ code: coupon.code, applied: res.coupon, error: '' });
    else setCoupon((c) => ({ ...c, applied: null, error: res?.message || 'Invalid coupon' }));
  };

  const submit = async () => {
    if (!declaration) { say('Please accept the declaration to submit.'); return; }
    setSaving(true);
    const res = await submitApplicationFinal(app.id, true);
    setSaving(false);
    if (res?.success) navigate(`/my/applications/${app.id}?submitted=1`, { replace: true });
    else say(res?.message || 'Could not submit your application');
  };

  const goStep = (n) => { if (n <= (app?.currentStep || 1) || n < step) { setErrors({}); say(''); setStep(n); } };

  // ---------------------------------------------------------------- render
  const shell = (content) => (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />
      <div className="max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 flex-1">
        <nav className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mb-3">
          <Link to="/" className="hover:text-[#0b4bd6]">Home</Link><ChevronRight className="w-3 h-3" />
          <Link to="/colleges" className="hover:text-[#0b4bd6]">Colleges</Link><ChevronRight className="w-3 h-3" />
          {college && <><Link to={`/colleges/${slug}`} className="hover:text-[#0b4bd6]">{college.name}</Link><ChevronRight className="w-3 h-3" /></>}
          <span className="text-slate-700">Apply Now</span>
        </nav>
        {content}
      </div>
      <Footer />
      <AuthModal stayOnPage />
      <CounsellingModal />
    </div>
  );

  if (authLoading || (booting && user)) return shell(<div className="py-24 text-center text-sm text-slate-400 flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Preparing your application...</div>);

  if (!user) {
    return shell(
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center mt-8">
        <span className="w-12 h-12 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center mx-auto"><Lock className="w-6 h-6" /></span>
        <h1 className="mt-3 text-lg font-extrabold text-[#0b1f4f]">Log in to apply{college ? ` to ${college.name}` : ''}</h1>
        <p className="text-sm text-slate-500 mt-1">Your application is saved to your account so you can finish it later and track it.</p>
        <button type="button" onClick={() => setAuthModalOpen(true)} className="mt-5 px-6 py-2.5 rounded-lg bg-[#0b4bd6] hover:bg-[#0a3fb4] text-white text-sm font-bold cursor-pointer">Login / Register</button>
      </div>,
    );
  }

  if (!college || !app) {
    return shell(
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center mt-8">
        <h1 className="text-lg font-extrabold text-[#0b1f4f]">We couldn't open this application</h1>
        <p className="text-sm text-slate-500 mt-1">{banner.message || 'The college may no longer be available.'}</p>
        <Link to="/colleges" className="mt-5 inline-block px-6 py-2.5 rounded-lg bg-[#0b4bd6] text-white text-sm font-bold">Browse colleges</Link>
      </div>,
    );
  }

  const fee = selectedOption?.totalFee || app.courseDetails?.feeSnapshot?.totalFee || 0;
  const docTypes = app.documentTypes || [];
  const uploadedCount = Object.keys(app.documents || {}).length;

  return shell(
    <div className="space-y-4">
      {/* Stepper */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 sm:px-8 py-4">
        <ol className="flex items-center gap-2 overflow-x-auto hide-scrollbar">
          {STEPS.map((s, i) => {
            const done = s.n < step;
            const current = s.n === step;
            return (
              <React.Fragment key={s.n}>
                <li>
                  <button type="button" onClick={() => goStep(s.n)} disabled={s.n > Math.max(step, app.currentStep || 1)} className="flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:cursor-default">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 ${done ? 'bg-emerald-500 text-white' : current ? 'bg-[#0b3fbf] text-white ring-4 ring-blue-100' : 'bg-slate-100 text-slate-500'}`}>
                      {done ? <Check className="w-4 h-4" strokeWidth={3} /> : s.n}
                    </span>
                    <span className={`text-[12.5px] font-semibold ${current ? 'text-[#0b1f4f]' : done ? 'text-slate-700' : 'text-slate-400'}`}>{s.label}</span>
                  </button>
                </li>
                {i < STEPS.length - 1 && <span className={`flex-1 min-w-6 h-0.5 rounded ${done ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
              </React.Fragment>
            );
          })}
        </ol>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
          <p className="text-[11.5px] font-semibold text-slate-500">Step {step} of 5</p>
          <div className="flex items-center gap-3 mt-1">
            <CollegeLogo college={college} size={40} className="border border-slate-200" />
            <div><div className="text-[12px] text-slate-500">Applying to</div><div className="text-[14px] font-extrabold text-[#0b1f4f] leading-tight">{college.name}</div></div>
          </div>

          <div className="mt-4 space-y-3">
            <Toast message={banner.message} tone={banner.tone} onClose={() => say('')} />
          </div>

          {/* ---------------- Step 1 ---------------- */}
          {step === 1 && (
            <section className="mt-4">
              <h1 className="text-[22px] font-extrabold text-[#0b1f4f]">Personal Details</h1>
              <p className="text-[12.5px] text-slate-500 mb-4">Enter your details exactly as on your official documents.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Full Name" required error={errors.fullName}><input value={personal.fullName || ''} onChange={(e) => setPersonal({ ...personal, fullName: e.target.value })} className={inputCls(errors.fullName)} placeholder="As per ID proof" autoComplete="name" /></Field>
                <Field label="Mobile Number" required error={errors.mobile}>
                  <div className="flex"><span className="px-3 py-2.5 border border-r-0 border-slate-300 rounded-l-md bg-slate-50 text-[13px] text-slate-600">+91</span>
                    <input value={personal.mobile || ''} onChange={(e) => setPersonal({ ...personal, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })} className={`${inputCls(errors.mobile)} rounded-l-none`} inputMode="numeric" placeholder="10-digit mobile" autoComplete="tel-national" /></div>
                </Field>
                <Field label="Email Address" required error={errors.email}><input type="email" value={personal.email || ''} onChange={(e) => setPersonal({ ...personal, email: e.target.value })} className={inputCls(errors.email)} placeholder="you@example.com" autoComplete="email" /></Field>
                <Field label="Date of Birth" required error={errors.dob}><input type="date" max={new Date().toISOString().slice(0, 10)} value={personal.dob || ''} onChange={(e) => setPersonal({ ...personal, dob: e.target.value })} className={inputCls(errors.dob)} autoComplete="bday" /></Field>
                <Field label="Gender" required error={errors.gender}>
                  <div className="flex gap-5 py-2.5">{['Male', 'Female', 'Other'].map((g) => (
                    <label key={g} className="flex items-center gap-2 text-[13px] text-slate-700 cursor-pointer"><input type="radio" name="gender" checked={personal.gender === g} onChange={() => setPersonal({ ...personal, gender: g })} className="accent-[#0b4bd6]" /> {g}</label>
                  ))}</div>
                </Field>
                <Field label="Category" required error={errors.category}>
                  <select value={personal.category || ''} onChange={(e) => setPersonal({ ...personal, category: e.target.value })} className={inputCls(errors.category)}>
                    <option value="">Select category</option>{['General', 'OBC', 'SC', 'ST', 'EWS'].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="State of Residence" required error={errors.state}>
                  <select value={personal.state || ''} onChange={(e) => setPersonal({ ...personal, state: e.target.value })} className={inputCls(errors.state)} autoComplete="address-level1">
                    <option value="">Select state</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="City" required error={errors.city}><input value={personal.city || ''} onChange={(e) => setPersonal({ ...personal, city: e.target.value })} className={inputCls(errors.city)} autoComplete="address-level2" /></Field>
                <Field label="Pincode" error={errors.pincode}><input value={personal.pincode || ''} onChange={(e) => setPersonal({ ...personal, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} className={inputCls(errors.pincode)} inputMode="numeric" autoComplete="postal-code" /></Field>
              </div>
            </section>
          )}

          {/* ---------------- Step 2 ---------------- */}
          {step === 2 && (
            <section className="mt-4">
              <h1 className="text-[22px] font-extrabold text-[#0b1f4f]">Academic Details</h1>
              <p className="text-[12.5px] text-slate-500 mb-4">Used to check eligibility and scholarships.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="10th Board" required error={errors.board10}><input value={academic.board10 || ''} onChange={(e) => setAcademic({ ...academic, board10: e.target.value })} className={inputCls(errors.board10)} placeholder="e.g. CBSE" /></Field>
                <Field label="10th Percentage" required error={errors.percentage10}><input inputMode="decimal" value={academic.percentage10 ?? ''} onChange={(e) => setAcademic({ ...academic, percentage10: e.target.value })} className={inputCls(errors.percentage10)} placeholder="e.g. 88.5" /></Field>
                <Field label="12th Board" required error={errors.board12}><input value={academic.board12 || ''} onChange={(e) => setAcademic({ ...academic, board12: e.target.value })} className={inputCls(errors.board12)} placeholder="e.g. CBSE" /></Field>
                <Field label="12th Percentage" required error={errors.percentage12}><input inputMode="decimal" value={academic.percentage12 ?? ''} onChange={(e) => setAcademic({ ...academic, percentage12: e.target.value })} className={inputCls(errors.percentage12)} placeholder="e.g. 82.4" /></Field>
                <Field label="12th Passing Year" required error={errors.passingYear12}><input inputMode="numeric" maxLength={4} value={academic.passingYear12 ?? ''} onChange={(e) => setAcademic({ ...academic, passingYear12: e.target.value.replace(/\D/g, '') })} className={inputCls(errors.passingYear12)} placeholder="e.g. 2020" /></Field>
                <Field label="12th Stream"><input value={academic.stream12 || ''} onChange={(e) => setAcademic({ ...academic, stream12: e.target.value })} className={inputCls()} placeholder="Science / Commerce / Arts" /></Field>
                <Field label="Entrance Exam (if any)"><input value={academic.entranceExam || ''} onChange={(e) => setAcademic({ ...academic, entranceExam: e.target.value })} className={inputCls()} placeholder="JEE / NEET / CUET / CAT ..." /></Field>
                <Field label="Entrance Score / Rank"><input value={academic.entranceScore || ''} onChange={(e) => setAcademic({ ...academic, entranceScore: e.target.value })} className={inputCls()} /></Field>
              </div>
              <div className="mt-5 rounded-lg border border-slate-200 p-4">
                <h2 className="text-[14px] font-extrabold text-[#0b1f4f]">Graduation details {isPg ? <span className="text-rose-500">*</span> : <span className="text-[11px] font-medium text-slate-400">(required for PG courses)</span>}</h2>
                <div className="grid sm:grid-cols-3 gap-4 mt-3">
                  <Field label="Degree" required={isPg} error={errors.graduationDegree}><input value={academic.graduationDegree || ''} onChange={(e) => setAcademic({ ...academic, graduationDegree: e.target.value })} className={inputCls(errors.graduationDegree)} placeholder="e.g. B.Tech" /></Field>
                  <Field label="Percentage" required={isPg} error={errors.graduationPercentage}><input inputMode="decimal" value={academic.graduationPercentage ?? ''} onChange={(e) => setAcademic({ ...academic, graduationPercentage: e.target.value })} className={inputCls(errors.graduationPercentage)} /></Field>
                  <Field label="Passing Year" required={isPg} error={errors.graduationYear}><input inputMode="numeric" maxLength={4} value={academic.graduationYear ?? ''} onChange={(e) => setAcademic({ ...academic, graduationYear: e.target.value.replace(/\D/g, '') })} className={inputCls(errors.graduationYear)} /></Field>
                </div>
              </div>
            </section>
          )}

          {/* ---------------- Step 3 ---------------- */}
          {step === 3 && (
            <section className="mt-4">
              <h1 className="text-[22px] font-extrabold text-[#0b1f4f]">Course &amp; Fees</h1>
              <p className="text-[12.5px] text-slate-500 mb-4">Choose the programme you are applying for.</p>
              {errors.collegeCourseId && <p className="text-[12px] font-semibold text-rose-600 mb-2">{errors.collegeCourseId}</p>}
              {options.length === 0 ? (
                <p className="text-sm text-slate-500 rounded-lg border border-dashed border-slate-300 p-6 text-center">This college has not listed courses yet. Please contact our counsellor to apply.</p>
              ) : (
                <div className="space-y-2">
                  {options.map((o) => {
                    const on = o.collegeCourseId === Number(course.collegeCourseId);
                    return (
                      <label key={o.collegeCourseId} className={`flex items-center gap-3 rounded-lg border px-4 py-3 cursor-pointer ${on ? 'border-[#0b4bd6] bg-blue-50/50' : 'border-slate-200 hover:border-[#0b4bd6]'}`}>
                        <input type="radio" name="course" checked={on} onChange={() => setCourse({ ...course, collegeCourseId: o.collegeCourseId, studyMode: o.mode || course.studyMode })} className="accent-[#0b4bd6]" />
                        <div className="flex-1 min-w-0"><div className="text-[13.5px] font-bold text-slate-900">{o.name}</div><div className="text-[11.5px] text-slate-500">{o.level} · {o.duration} · {o.mode}{o.eligibility ? ` · ${o.eligibility}` : ''}</div></div>
                        <div className="text-right"><div className="text-[10.5px] text-slate-400">Total fees</div><div className="text-[14px] font-extrabold text-[#0b1f4f]">{formatINR(o.totalFee) || '—'}</div></div>
                      </label>
                    );
                  })}
                </div>
              )}
              <div className="grid sm:grid-cols-3 gap-4 mt-5">
                <Field label="Specialization (optional)"><input value={course.specialization} onChange={(e) => setCourse({ ...course, specialization: e.target.value })} className={inputCls()} placeholder="e.g. Marketing" /></Field>
                <Field label="Study Mode"><select value={course.studyMode} onChange={(e) => setCourse({ ...course, studyMode: e.target.value })} className={inputCls()}>{['Full Time', 'Part Time', 'Online', 'Distance'].map((m) => <option key={m}>{m}</option>)}</select></Field>
                <Field label="Session"><input value={course.session} onChange={(e) => setCourse({ ...course, session: e.target.value })} className={inputCls()} /></Field>
              </div>
              {fee > 0 && <p className="mt-4 text-[12px] text-slate-600 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">Indicative total fee: <b className="text-[#0b1f4f]">{formatINR(fee)}</b>. Your final fee, scholarship and instalment plan are confirmed in your admission offer.</p>}
            </section>
          )}

          {/* ---------------- Step 4 ---------------- */}
          {step === 4 && (
            <section className="mt-4">
              <h1 className="text-[22px] font-extrabold text-[#0b1f4f]">Upload Required Documents</h1>
              <p className="text-[12.5px] text-slate-500">Please upload clear and valid documents. All files should be in PDF, JPG or PNG format.</p>
              <p className="mt-3 flex items-center gap-2 rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-[12px] text-emerald-800"><ShieldCheck className="w-4 h-4" /> All uploaded documents are secure and will only be used for admission processing.</p>
              <div className="grid md:grid-cols-2 gap-3 mt-5">
                {docTypes.filter((d) => d.key !== 'other' && (d.key !== 'graduation_marksheet' || isPg || d.required)).map((t) => {
                  const d = app.documents?.[t.key];
                  return (
                    <div key={t.key} className="rounded-lg border border-slate-200 p-3.5 flex gap-3">
                      <span className="w-9 h-9 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"><FileText className="w-4 h-4" /></span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-bold text-slate-900">{t.label}{t.required && <span className="text-rose-500"> *</span>}</div>
                        <div className="text-[11px] text-slate-500">{t.hint}</div>
                        <div className="text-[10.5px] text-slate-400 mt-0.5">{t.formats}</div>
                        {d ? (
                          <div className="mt-2 flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${docTone(d.status)}`}>{d.status}</span>
                            <span className="text-[11px] text-slate-600 truncate max-w-[150px]" title={d.fileName}>{d.fileName}</span>
                            <button type="button" onClick={() => removeDoc(t.key)} className="text-rose-500 hover:text-rose-700 cursor-pointer" title="Remove" aria-label={`Remove ${t.label}`}><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => fileInputs.current[t.key]?.click()} disabled={uploading[t.key]} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[11.5px] font-bold hover:bg-blue-50 cursor-pointer disabled:opacity-60">
                            {uploading[t.key] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />} Upload
                          </button>
                        )}
                        <input ref={(el) => { fileInputs.current[t.key] = el; }} type="file" hidden accept={t.accept.join(',')} onChange={(e) => { onFile(t, e.target.files?.[0]); e.target.value = ''; }} />
                      </div>
                      {previews[t.key] && <img src={previews[t.key]} alt="" className="w-14 h-16 object-cover rounded border border-slate-200 shrink-0" />}
                    </div>
                  );
                })}
                {(() => {
                  const t = docTypes.find((d) => d.key === 'other');
                  const d = app.documents?.other;
                  return t && (
                    <div className="rounded-lg border border-slate-200 p-3.5 flex gap-3">
                      <span className="w-9 h-9 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"><FileText className="w-4 h-4" /></span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-bold text-slate-900">{t.label}</div><div className="text-[11px] text-slate-500">{t.hint}</div><div className="text-[10.5px] text-slate-400 mt-0.5">{t.formats}</div>
                        {d ? (
                          <div className="mt-2 flex items-center gap-2"><span className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${docTone(d.status)}`}>{d.status}</span><span className="text-[11px] text-slate-600 truncate max-w-[150px]">{d.fileName}</span><button type="button" onClick={() => removeDoc('other')} className="text-rose-500 cursor-pointer" aria-label="Remove"><Trash2 className="w-3.5 h-3.5" /></button></div>
                        ) : (
                          <button type="button" onClick={() => fileInputs.current.other?.click()} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[11.5px] font-bold hover:bg-blue-50 cursor-pointer"><UploadCloud className="w-3.5 h-3.5" /> Upload</button>
                        )}
                        <input ref={(el) => { fileInputs.current.other = el; }} type="file" hidden accept={t.accept.join(',')} onChange={(e) => { onFile(t, e.target.files?.[0]); e.target.value = ''; }} />
                      </div>
                    </div>
                  );
                })()}
              </div>
              <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-4">
                <h3 className="flex items-center gap-2 text-[13px] font-extrabold text-[#0b1f4f]"><Info className="w-4 h-4" /> Important Guidelines</h3>
                <ul className="mt-2 space-y-1 text-[12px] text-slate-600">{['File size should be less than 5MB (photo: 2MB)', 'Ensure the document is clear and readable', 'All documents should be self-attested', 'Original documents will be required at the time of admission'].map((g) => <li key={g} className="flex gap-2"><Check className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" strokeWidth={3} />{g}</li>)}</ul>
              </div>
            </section>
          )}

          {/* ---------------- Step 5 ---------------- */}
          {step === 5 && (
            <section className="mt-4">
              <h1 className="text-[22px] font-extrabold text-[#0b1f4f]">Review Your Application</h1>
              <p className="text-[12.5px] text-slate-500">Please review all the details carefully before final submission.</p>
              <p className="mt-3 flex items-center gap-2 rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-[12px] text-emerald-800"><CheckCircle2 className="w-4 h-4" /> Verify all details before submitting. You can edit any section using the Edit option.</p>

              {[
                { n: 1, title: 'Personal Details', icon: User, rows: [['Name', personal.fullName], ['Gender / DOB', `${personal.gender || '—'} · ${personal.dob || '—'}`], ['Mobile', personal.mobile && `+91 ${personal.mobile}`], ['Email', personal.email], ['Category', personal.category], ['Location', [personal.city, personal.state, personal.pincode].filter(Boolean).join(', ')]] },
                { n: 2, title: 'Academic Details', icon: GraduationCap, rows: [['10th', `${academic.board10 || '—'} · ${academic.percentage10 ?? '—'}%`], ['12th', `${academic.board12 || '—'} · ${academic.percentage12 ?? '—'}% (${academic.passingYear12 || '—'})`], ...(academic.graduationDegree ? [['Graduation', `${academic.graduationDegree} · ${academic.graduationPercentage ?? '—'}% (${academic.graduationYear || '—'})`]] : []), ...(academic.entranceExam ? [['Entrance', `${academic.entranceExam} ${academic.entranceScore || ''}`]] : [])] },
                { n: 3, title: 'Course & Fees', icon: Wallet, rows: [['Course', selectedOption?.name], ['Duration / Mode', selectedOption && `${selectedOption.duration} · ${course.studyMode}`], ['Specialization', course.specialization || '—'], ['Session', course.session], ['Total Fees', formatINR(fee)]] },
              ].map((sec) => (
                <div key={sec.n} className="mt-3 rounded-lg border border-slate-200 p-4">
                  <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-[14px] font-extrabold text-[#0b1f4f]"><sec.icon className="w-4 h-4 text-[#0b4bd6]" /> {sec.title}</h2>
                    <button type="button" onClick={() => setStep(sec.n)} className="flex items-center gap-1 px-3 py-1 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[11px] font-bold hover:bg-blue-50 cursor-pointer"><Pencil className="w-3 h-3" /> Edit</button></div>
                  <dl className="mt-3 grid sm:grid-cols-2 gap-x-8 gap-y-2 text-[12.5px]">{sec.rows.map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-28 shrink-0 text-slate-500">{k}</dt><dd className="font-semibold text-slate-800 break-words min-w-0">{v || '—'}</dd></div>)}</dl>
                </div>
              ))}
              <div className="mt-3 rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-[14px] font-extrabold text-[#0b1f4f]"><FolderOpen className="w-4 h-4 text-[#0b4bd6]" /> Documents Uploaded ({uploadedCount})</h2>
                  <button type="button" onClick={() => setStep(4)} className="flex items-center gap-1 px-3 py-1 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[11px] font-bold hover:bg-blue-50 cursor-pointer"><Pencil className="w-3 h-3" /> Edit</button></div>
                <div className="mt-3 flex flex-wrap gap-2">{Object.entries(app.documents || {}).map(([k]) => <span key={k} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700"><Check className="w-3 h-3 text-emerald-500" strokeWidth={3} />{docTypes.find((t) => t.key === k)?.label || k}</span>)}</div>
              </div>

              <label className="mt-4 flex items-start gap-3 text-[12px] text-slate-600 cursor-pointer">
                <input type="checkbox" checked={declaration} onChange={(e) => setDeclaration(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#0b4bd6]" />
                <span>I hereby declare that all the information provided above is true and correct to the best of my knowledge. I understand that any false information may lead to cancellation of my application.</span>
              </label>
              <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-[11.5px] text-slate-700">
                <b>Important Note</b>
                <ul className="mt-1 space-y-0.5"><li>After submission, our admission team will verify your application and documents.</li><li>You will receive updates on your registered email and SMS / WhatsApp.</li></ul>
              </div>
            </section>
          )}

          {/* ---------------- Footer buttons ---------------- */}
          <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={back} disabled={step === 1 || saving} className="flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[13px] font-bold hover:bg-blue-50 disabled:opacity-40 cursor-pointer"><ArrowLeft className="w-4 h-4" /> Previous</button>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={saveLater} disabled={saving} className="px-5 py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[13px] font-bold hover:bg-blue-50 disabled:opacity-60 cursor-pointer">Save &amp; Continue Later</button>
              {step < 5 ? (
                <button type="button" onClick={next} disabled={saving} className="flex items-center gap-2 px-7 py-2.5 rounded-md bg-[#0b3fbf] hover:bg-[#0a3498] disabled:opacity-60 text-white text-[13px] font-bold cursor-pointer">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null} {step === 4 ? 'Continue to Review' : 'Save & Continue'} <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button type="button" onClick={submit} disabled={saving} className="flex items-center gap-2 px-7 py-2.5 rounded-md bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white text-[13px] font-bold cursor-pointer">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />} Submit Application <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ---------------- Right column ---------------- */}
        <aside className="space-y-4">
          {step === 5 ? (
            <>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-[15px] font-extrabold text-[#0b1f4f]">Application Summary</h3>
                <div className="mt-3 flex items-center gap-3"><CollegeLogo college={college} size={44} className="border border-slate-200" />
                  <div className="min-w-0"><div className="text-[13px] font-bold text-slate-900 leading-tight">{college.name}</div><div className="text-[11px] text-slate-500">{[college.city, college.state].filter(Boolean).join(', ')}</div></div></div>
                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-[12px] text-slate-700 space-y-0.5">
                  <div className="font-bold">{selectedOption?.name || 'Programme'}</div>
                  {course.specialization && <div className="text-slate-500">Specialization: {course.specialization}</div>}
                  <div className="text-slate-500">Session: {course.session}</div>
                </div>
                <dl className="mt-3 space-y-2 text-[12.5px]">
                  <div className="flex justify-between"><dt className="text-slate-500">Tuition Fees</dt><dd className="font-semibold">{formatINR(fee) || '—'}</dd></div>
                  {coupon.applied && <div className="flex justify-between text-emerald-700"><dt>{coupon.applied.label}</dt><dd className="font-semibold">- {formatINR(coupon.applied.amount)}</dd></div>}
                  <div className="flex justify-between pt-2 border-t border-slate-200 text-[14px] font-extrabold text-emerald-700"><dt>Estimated Total</dt><dd>{formatINR(Math.max(0, fee - (coupon.applied?.amount || 0))) || '—'}</dd></div>
                </dl>
                <p className="mt-2 text-[10.5px] text-slate-400">Scholarships (if eligible) are added when your offer is issued.</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-[14px] font-extrabold text-[#0b1f4f]">Have a Coupon Code?</h3>
                <div className="mt-2 flex gap-2"><input value={coupon.code} onChange={(e) => setCoupon({ ...coupon, code: e.target.value.toUpperCase(), error: '' })} placeholder="Enter code" className={`${inputCls(coupon.error)} !py-2 uppercase`} />
                  <button type="button" onClick={applyCode} disabled={!coupon.code} className="px-4 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50 disabled:opacity-40 cursor-pointer">Apply</button></div>
                {coupon.error && <p className="text-[11px] font-semibold text-rose-600 mt-1">{coupon.error}</p>}
                {coupon.applied && <p className="text-[11px] font-semibold text-emerald-700 mt-1">✓ {coupon.applied.label} applied</p>}
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-start gap-3"><Headset className="w-9 h-9 text-[#0b4bd6] shrink-0" /><div><h3 className="text-[14px] font-extrabold text-[#0b1f4f]">Need Help?</h3>
                <p className="text-[11.5px] text-slate-500">Call us: <a href={BRAND.phoneHref} className="font-bold text-[#0b4bd6]">{BRAND.phone}</a></p><p className="text-[10.5px] text-slate-400">Mon - Sat (10 AM - 6 PM)</p></div></div>
            </div>
          )}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3"><ShieldCheck className="w-8 h-8 text-emerald-500 shrink-0" /><div className="text-[12px] leading-snug"><b className="text-slate-800">Your information is safe &amp; secure</b><div className="text-slate-500">Documents are stored privately and used only for admission.</div></div></div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 text-[12px] text-slate-600"><Phone className="w-4 h-4 inline mr-1.5 text-[#0b4bd6]" />Progress is auto-saved at every step — you can leave and continue from <Link to="/my/applications" className="font-bold text-[#0b4bd6] hover:underline">My Applications</Link>.</div>
        </aside>
      </div>

      <div className="rounded-xl bg-[#0b1f4f] text-white px-6 py-4 grid sm:grid-cols-3 gap-4 text-[12px]">
        <div className="flex items-center gap-3"><ShieldCheck className="w-7 h-7 text-emerald-400" /><div><b className="block text-[13px]">100% Secure Process</b>Your data is protected</div></div>
        <div className="flex items-center gap-3"><User className="w-7 h-7 text-blue-300" /><div><b className="block text-[13px]">Expert Guidance</b>Get help at every step</div></div>
        <div className="flex items-center gap-3"><Headset className="w-7 h-7 text-emerald-400" /><div><b className="block text-[13px]">24/7 Support</b>We're here to help you</div></div>
      </div>
    </div>,
  );
}
