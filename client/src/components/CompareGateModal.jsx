import React, { useEffect, useState } from 'react';
import { X, Lock, GitCompare, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitLead } from '../services/api';

// Shown the first time someone tries to compare colleges: they must send a quick enquiry first.
// On success the comparison is unlocked (on this device) and the college they picked is added.
export default function CompareGateModal() {
  const { compareGate, closeCompareGate, unlockCompare, user, selectedCity } = useAuth();
  const open = compareGate.open;
  const pending = compareGate.pending;
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', course: '' });
  const [status, setStatus] = useState({ sending: false, error: '' });

  useEffect(() => {
    if (!open) return;
    setStatus({ sending: false, error: '' });
    setForm((f) => ({
      ...f,
      fullName: f.fullName || user?.fullName || '',
      phone: f.phone || String(user?.phone || '').slice(-10),
      email: f.email || user?.email || '',
    }));
  }, [open, user]);

  if (!open) return null;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const input = 'w-full px-3 py-2.5 border border-slate-300 rounded-md text-[13px] bg-white placeholder-slate-400 focus:outline-hidden focus:border-[#0b4bd6]';

  const submit = async (e) => {
    e.preventDefault();
    if (form.fullName.trim().length < 2) { setStatus({ sending: false, error: 'Please enter your name' }); return; }
    if (!/^[6-9]\d{9}$/.test(form.phone)) { setStatus({ sending: false, error: 'Enter a valid 10-digit mobile number' }); return; }
    setStatus({ sending: true, error: '' });
    const res = await submitLead({
      fullName: form.fullName.trim(),
      phone: form.phone,
      email: form.email.trim() || undefined,
      city: selectedCity,
      preferredCollegeId: pending?.id,
      source: 'Compare Enquiry',
      notes: `Wants to compare colleges${pending ? ` — started with ${pending.name}` : ''}${form.course ? `. Interested in: ${form.course}` : ''}`,
    });
    if (res?.success) {
      setStatus({ sending: false, error: '' });
      unlockCompare();
    } else {
      setStatus({ sending: false, error: res?.message || 'Could not submit. Please try again.' });
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60" role="dialog" aria-modal="true" aria-labelledby="compare-gate-title" onClick={closeCompareGate}>
      <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={closeCompareGate} aria-label="Close" className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
        <span className="w-12 h-12 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center"><GitCompare className="w-6 h-6" /></span>
        <h3 id="compare-gate-title" className="mt-3 text-[19px] font-extrabold text-[#0b1f4f]">Fill a quick enquiry to compare colleges</h3>
        <p className="text-[12.5px] text-slate-500 mt-1">
          {pending ? <>To add <b className="text-slate-700">{pending.name}</b> and compare it side by side, </> : 'To compare colleges side by side, '}
          share your details once. Our counsellor may call you to help with fees, scholarships and admissions.
        </p>

        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          <label className="block text-[12px] font-semibold text-slate-700">Full Name *
            <input value={form.fullName} onChange={set('fullName')} autoComplete="name" placeholder="Enter your full name" className={`${input} mt-1 font-normal`} /></label>
          <label className="block text-[12px] font-semibold text-slate-700">Mobile Number *
            <div className="mt-1 flex"><span className="px-3 py-2.5 border border-r-0 border-slate-300 rounded-l-md bg-slate-50 text-[13px] text-slate-600">+91</span>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile number" className={`${input} rounded-l-none font-normal`} /></div></label>
          <label className="block text-[12px] font-semibold text-slate-700">Email (optional)
            <input type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" className={`${input} mt-1 font-normal`} /></label>
          <label className="block text-[12px] font-semibold text-slate-700">Course you are interested in (optional)
            <input value={form.course} onChange={set('course')} placeholder="e.g. MBA, B.Tech" className={`${input} mt-1 font-normal`} /></label>

          {status.error && <p role="alert" className="text-[12px] font-semibold text-rose-600">{status.error}</p>}

          <button type="submit" disabled={status.sending} className="w-full py-3 rounded-md bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white text-[14px] font-bold flex items-center justify-center gap-2 cursor-pointer">
            {status.sending ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting...</> : 'Submit & Start Comparing'}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500"><Lock className="w-3 h-3" /> We respect your privacy. No spam.</p>
        </form>
      </div>
    </div>
  );
}
