import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ArrowRight, CheckCircle2, AlertCircle, Loader2, FlaskConical } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { requestOtp as apiRequestOtp } from '../services/api';
import Logo from './Logo';

const RESEND_SECONDS = 30;
const field = 'w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-[#0b4bd6] focus:outline-hidden';
const primary = 'w-full py-3 bg-[#0b4bd6] hover:bg-[#0a3fb4] disabled:opacity-60 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer';

function PhoneInput({ value, onChange, disabled, id }) {
  return (
    <div className="relative flex items-center">
      <span className="absolute left-3 text-xs font-bold text-slate-400">+91</span>
      <input
        id={id} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} required disabled={disabled}
        value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))}
        placeholder="10-digit mobile number" className={`${field} pl-12`}
      />
    </div>
  );
}

export default function AuthModal({ isOpen, onClose, stayOnPage = false }) {
  const { authModalOpen, setAuthModalOpen, loginWithPassword, loginWithOtp } = useAuth();
  const navigate = useNavigate();

  const open = isOpen !== undefined ? isOpen : authModalOpen;
  const close = onClose || (() => setAuthModalOpen(false));

  const [tab, setTab] = useState('otp'); // 'otp' | 'password' | 'register'
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState('');        // only set when the API runs in development
  const [resendIn, setResendIn] = useState(0);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  if (!open) return null;

  const switchTab = (next) => {
    setTab(next); setOtpSent(false); setOtp(''); setDevOtp(''); setErrorMsg(''); setResendIn(0);
  };

  const handleLoggedIn = (user, welcome) => {
    setSuccessMsg(welcome || `Welcome back, ${user?.fullName || 'there'}!`);
    setTimeout(() => {
      close();
      setSuccessMsg(''); setOtpSent(false); setOtp(''); setDevOtp(''); setPassword('');
      if (!stayOnPage) navigate(`/dashboard/${user?.role || 'student'}`);
    }, 900);
  };

  const sendOtp = async () => {
    setErrorMsg('');
    if (!/^[6-9]\d{9}$/.test(phone)) { setErrorMsg('Please enter a valid 10-digit mobile number.'); return false; }
    if (tab === 'register') {
      if (fullName.trim().length < 2) { setErrorMsg('Please enter your full name.'); return false; }
      if (password.length < 6) { setErrorMsg('Password must be at least 6 characters.'); return false; }
    }
    setSubmitting(true);
    const res = await apiRequestOtp(phone);
    setSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.message || 'Failed to send OTP. Please try again.');
      if (res.retryAfterSeconds) { setOtpSent(true); setResendIn(res.retryAfterSeconds); }
      return false;
    }
    setOtpSent(true);
    setOtp('');
    setDevOtp(res.simulatedOtp || '');
    setResendIn(RESEND_SECONDS);
    return true;
  };

  const handleOtpForm = async (e) => {
    e.preventDefault();
    if (!otpSent) { await sendOtp(); return; }
    setErrorMsg('');
    setSubmitting(true);
    const res = await loginWithOtp(phone, otp, fullName, 'student', tab === 'register' ? password : undefined);
    setSubmitting(false);
    if (res.success) handleLoggedIn(res.user, tab === 'register' ? `Account created. Welcome, ${res.user?.fullName || 'there'}!` : undefined);
    else setErrorMsg(res.message || 'Invalid or expired OTP.');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const res = await loginWithPassword(identifier.trim(), password);
    setSubmitting(false);
    if (res.success) handleLoggedIn(res.user);
    else setErrorMsg(res.message || 'Invalid email/phone or password.');
  };

  const otpBlock = (
    <div>
      <label htmlFor="auth-otp" className="block text-xs font-bold text-slate-700 mb-1.5">Enter 6-digit OTP</label>
      <input
        id="auth-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
        value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
        placeholder="······" className={`${field} tracking-[0.5em] text-center font-bold text-lg`}
      />
      <div className="flex justify-between items-center text-[11px] mt-1.5 text-slate-500">
        <span>OTP sent to +91 {phone}</span>
        <button type="button" onClick={() => { setOtpSent(false); setOtp(''); setDevOtp(''); setErrorMsg(''); }} className="text-[#0b4bd6] font-bold hover:underline cursor-pointer">Change number</button>
      </div>
      <div className="text-[11px] mt-1 text-slate-500">
        {resendIn > 0 ? <span>Resend OTP in {resendIn}s</span> : <button type="button" onClick={sendOtp} disabled={submitting} className="text-[#0b4bd6] font-bold hover:underline cursor-pointer">Resend OTP</button>}
      </div>
      {devOtp && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-800">
          <FlaskConical className="w-4 h-4 shrink-0 mt-0.5" />
          <span><b>Test mode:</b> SMS is not connected, so your OTP is <b className="tracking-widest">{devOtp}</b>. (This box never appears on the live site.)</span>
        </p>
      )}
    </div>
  );

  const tabBtn = (id, label) => (
    <button type="button" role="tab" aria-selected={tab === id} onClick={() => switchTab(id)}
      className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${tab === id ? 'bg-white text-[#0b4bd6] shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>{label}</button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Login or register" onClick={close}>
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-100 relative max-h-[94vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={close} aria-label="Close" className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <Logo showTagline={false} />
          <p className="mt-1 text-xs text-slate-500 font-medium">Access admissions, shortlists &amp; counselling portal</p>
        </div>

        <div role="tablist" className="flex bg-slate-100 p-1 rounded-xl mb-6 text-xs font-bold">
          {tabBtn('otp', 'OTP Login')}
          {tabBtn('password', 'Password')}
          {tabBtn('register', 'Register')}
        </div>

        {successMsg ? (
          <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h4 className="text-base font-bold text-emerald-900">You are logged in</h4>
            <p className="text-xs text-emerald-700">{successMsg}</p>
          </div>
        ) : (
          <>
            {errorMsg && (
              <div role="alert" className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                <span>{errorMsg}</span>
              </div>
            )}

            {tab === 'otp' && (
              <form onSubmit={handleOtpForm} className="space-y-4">
                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-bold text-slate-700 mb-1.5">Mobile Number</label>
                  <PhoneInput id="auth-phone" value={phone} onChange={setPhone} disabled={otpSent} />
                  {!otpSent && <p className="mt-1.5 text-[11px] text-slate-500">New here? We will create your student account when you verify the OTP.</p>}
                </div>
                {otpSent && otpBlock}
                <button type="submit" disabled={submitting} className={primary}>
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>{submitting ? 'Please wait...' : (otpSent ? 'Verify OTP & Login' : 'Send OTP')}</span>
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            )}

            {tab === 'password' && (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label htmlFor="auth-identifier" className="block text-xs font-bold text-slate-700 mb-1.5">Phone or Email</label>
                  <input id="auth-identifier" type="text" required autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Enter phone or registered email" className={field} />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
                  <input id="auth-password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password" className={field} />
                </div>
                <button type="submit" disabled={submitting} className={primary}>
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>{submitting ? 'Logging in...' : 'Log In'}</span>
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
                <p className="text-center text-[11.5px] text-slate-500">Forgot your password or no account yet? <button type="button" onClick={() => switchTab('otp')} className="text-[#0b4bd6] font-bold hover:underline cursor-pointer">Login with OTP</button></p>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleOtpForm} className="space-y-4">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700 mb-1.5">Full Name</label>
                  <input id="reg-name" type="text" required autoComplete="name" disabled={otpSent} value={fullName} onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rahul Sharma" className={field} />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-bold text-slate-700 mb-1.5">Mobile Number</label>
                  <PhoneInput id="reg-phone" value={phone} onChange={setPhone} disabled={otpSent} />
                </div>
                <div>
                  <label htmlFor="reg-password" className="block text-xs font-bold text-slate-700 mb-1.5">Create Password</label>
                  <input id="reg-password" type="password" required minLength={6} maxLength={72} autoComplete="new-password" disabled={otpSent} value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters" className={field} />
                </div>
                {otpSent && otpBlock}
                <button type="submit" disabled={submitting} className={`${primary} !bg-[#f97316] hover:!bg-[#ea580c]`}>
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>{submitting ? 'Please wait...' : (otpSent ? 'Verify OTP & Create Account' : 'Send OTP to Verify')}</span>
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
                <p className="text-center text-[11px] text-slate-500">We verify your mobile number by OTP before creating the account.</p>
              </form>
            )}
          </>
        )}

        <div className="mt-6 text-center text-[11px] text-slate-400">
          By signing in you agree to Shikhar360's <a href="#terms" className="underline">Terms of Service</a> &amp; <a href="#privacy" className="underline">Privacy Policy</a>.
        </div>
      </div>
    </div>
  );
}
