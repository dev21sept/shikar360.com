import React, { useEffect, useState } from 'react';
import { X, Check, Lock } from 'lucide-react';
import { submitLead } from '../services/api';
import { useAuth } from '../context/AuthContext';

// Enquiry / apply dialog used by the sticky action bars. `college` is optional.
export default function EnquiryModal({ open, onClose, college = null, courseOptions = [], onApply }) {
  const { user, selectedCity } = useAuth();
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', course: '' });
  const [status, setStatus] = useState({ sending: false, done: false, error: '' });

  useEffect(() => {
    if (open) {
      setStatus({ sending: false, done: false, error: '' });
      setForm((f) => ({ ...f, fullName: f.fullName || user?.fullName || '', phone: f.phone || user?.phone || '', email: f.email || user?.email || '' }));
    }
  }, [open, user]);

  if (!open) return null;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const input = 'w-full px-3 py-2.5 border border-slate-200 rounded-md text-[13px] placeholder-slate-400 focus:outline-hidden focus:border-[#0b4bd6] bg-white';

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{10}$/.test(form.phone)) { setStatus({ sending: false, done: false, error: 'Enter a valid 10-digit mobile number' }); return; }
    setStatus({ sending: true, done: false, error: '' });
    const res = await submitLead({
      fullName: form.fullName, phone: form.phone, email: form.email, city: selectedCity,
      preferredCollegeId: college?.id,
      source: college ? `Enquiry: ${college.name}` : 'Website Enquiry',
      notes: `Interested in: ${form.course || 'General enquiry'}`,
    });
    setStatus(res?.success ? { sending: false, done: true, error: '' } : { sending: false, done: false, error: res?.message || 'Could not submit. Please try again.' });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60" onClick={onClose}>
      <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
        {status.done ? (
          <div className="py-8 text-center">
            <Check className="w-12 h-12 mx-auto text-emerald-500" />
            <h3 className="mt-2 text-base font-bold text-slate-900">Enquiry submitted!</h3>
            <p className="text-xs text-slate-500 mt-1">A counsellor will call you shortly{college ? ` about ${college.name}` : ''}.</p>
            <button type="button" onClick={onClose} className="mt-4 px-5 py-2 bg-[#0b4bd6] text-white rounded-md text-xs font-bold cursor-pointer">Done</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <h3 className="text-lg font-extrabold text-[#0b1f4f]">Enquire / Apply Now</h3>
              <p className="text-xs text-slate-500 mt-0.5">{college ? `Get admission & fee details for ${college.name}.` : 'Get free expert guidance on admissions.'}</p>
            </div>
            <input required value={form.fullName} onChange={set('fullName')} placeholder="Full Name" className={input} />
            <input required inputMode="numeric" maxLength={10} value={form.phone} onChange={set('phone')} placeholder="10-digit Mobile Number" className={input} />
            <input type="email" value={form.email} onChange={set('email')} placeholder="Email ID (optional)" className={input} />
            {courseOptions.length > 0 && (
              <select value={form.course} onChange={set('course')} className={input}>
                <option value="">Select Course</option>
                {courseOptions.map((n) => <option key={n}>{n}</option>)}
              </select>
            )}
            {status.error && <p className="text-xs font-semibold text-rose-600">{status.error}</p>}
            <button type="submit" disabled={status.sending} className="w-full py-3 rounded-md bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white text-sm font-bold cursor-pointer">
              {status.sending ? 'Submitting...' : 'Request Callback'}
            </button>
            {onApply && (
              <button type="button" onClick={() => { onClose(); onApply(); }} className="w-full py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] hover:bg-blue-50 text-sm font-bold cursor-pointer">
                Start Admission Application
              </button>
            )}
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500"><Lock className="w-3 h-3" /> 100% Secure &amp; Privacy Protected</p>
          </form>
        )}
      </div>
    </div>
  );
}
