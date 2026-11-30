import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Sparkles, Check, ShieldCheck, Clock, BarChart3, Target } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import CounsellingModal from '../components/CounsellingModal';
import AuthModal from '../components/AuthModal';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_PREFS, PRIORITIES, GOALS, BUDGET_LIMITS } from '../utils/matchScore';
import { formatINR } from '../utils/college';

const COURSES = ['MBA', 'B.Tech', 'BBA', 'MCA', 'BCA', 'B.Com', 'M.Com', 'LLB', 'B.Pharm', 'Nursing', 'B.Sc', 'MA'];
const STATES = ['Madhya Pradesh', 'Maharashtra', 'Delhi', 'Uttar Pradesh', 'Rajasthan', 'Gujarat', 'Karnataka', 'Tamil Nadu', 'Punjab', 'Haryana', 'Telangana', 'West Bengal'];
const BUDGET_PRESETS = [
  ['Under ₹1L', 25000, 100000], ['₹1L - ₹3L', 100000, 300000], ['₹3L - ₹6L', 300000, 600000], ['₹6L - ₹10L', 600000, 1000000], ['₹10L+', 1000000, 2000000],
];

const STEP_TITLES = ['Course', 'Budget', 'Duration', 'Learning mode', 'Priorities', 'Location', 'Career goal'];

function Choice({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick}
      className={`px-5 py-2.5 rounded-lg border text-[13px] font-semibold cursor-pointer transition-colors ${active ? 'bg-[#0b3fbf] text-white border-[#0b3fbf]' : 'bg-white text-slate-700 border-slate-300 hover:border-[#0b4bd6]'}`}>
      {children}
    </button>
  );
}

export default function QuizPage() {
  const { preferences, setPreferences } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [prefs, setPrefs] = useState({ ...DEFAULT_PREFS, ...(preferences || {}) });
  const set = (patch) => setPrefs((p) => ({ ...p, ...patch }));

  const togglePriority = (id) => {
    const has = prefs.priorities.includes(id);
    if (!has && prefs.priorities.length >= 3) return;
    set({ priorities: has ? prefs.priorities.filter((x) => x !== id) : [...prefs.priorities, id] });
  };

  const finish = () => {
    setPreferences({ ...prefs, completedAt: undefined });
    navigate('/recommendations');
  };

  const total = STEP_TITLES.length;
  const last = step === total;

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />

      <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 py-8 flex-1">
        <div className="text-center mb-6">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#0b4bd6] text-xs font-bold"><Sparkles className="w-3.5 h-3.5" /> Smart Recommendations</span>
          <h1 className="mt-3 text-[28px] font-extrabold text-[#0b1f4f]">Find your Best Match college</h1>
          <p className="text-sm text-slate-600 mt-1">Answer 7 quick questions. We'll score every college for you and explain why.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            {/* step dots */}
            <div className="flex items-center gap-2 mb-6" aria-label={`Step ${step} of ${total}`}>
              {STEP_TITLES.map((t, i) => {
                const n = i + 1;
                const done = n < step;
                return (
                  <React.Fragment key={t}>
                    <button type="button" onClick={() => n <= step && setStep(n)} title={t}
                      className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${n === step ? 'bg-[#0b2a6f] text-white' : done ? 'bg-emerald-500 text-white cursor-pointer' : 'bg-slate-100 text-slate-500'}`}>
                      {done ? <Check className="w-4 h-4" /> : n}
                    </button>
                    {n < total && <span className={`flex-1 h-0.5 rounded ${done ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
                  </React.Fragment>
                );
              })}
            </div>

            <p className="text-xs font-semibold text-slate-500">Step {step} of {total}</p>

            {step === 1 && (
              <section>
                <h2 className="text-xl font-extrabold text-[#0b1f4f] mt-1">Which course are you looking for?</h2>
                <p className="text-sm text-slate-500 mt-1 mb-4">We'll only compare colleges that offer it (if enough do).</p>
                <div className="flex flex-wrap gap-2">
                  <Choice active={prefs.course === ''} onClick={() => set({ course: '' })}>Not sure yet</Choice>
                  {COURSES.map((c) => <Choice key={c} active={prefs.course === c} onClick={() => set({ course: c })}>{c}</Choice>)}
                </div>
              </section>
            )}

            {step === 2 && (
              <section>
                <h2 className="text-xl font-extrabold text-[#0b1f4f] mt-1">What is your total budget for the course?</h2>
                <p className="text-sm text-slate-500 mt-1 mb-4">Total program fee, not per year.</p>
                <div className="flex flex-wrap gap-2 mb-5">
                  {BUDGET_PRESETS.map(([label, min, max]) => (
                    <Choice key={label} active={prefs.budgetMin === min && prefs.budgetMax === max} onClick={() => set({ budgetMin: min, budgetMax: max })}>{label}</Choice>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[13px] font-bold text-[#0b1f4f] mb-2">
                  <span>{formatINR(prefs.budgetMin)}</span><span>{formatINR(prefs.budgetMax)}{prefs.budgetMax >= BUDGET_LIMITS.max ? '+' : ''}</span>
                </div>
                <label className="block text-[11px] font-semibold text-slate-500">Minimum
                  <input type="range" {...BUDGET_LIMITS} value={prefs.budgetMin} onChange={(e) => set({ budgetMin: Math.min(Number(e.target.value), prefs.budgetMax - BUDGET_LIMITS.step) })} className="w-full accent-[#0b4bd6]" />
                </label>
                <label className="block text-[11px] font-semibold text-slate-500 mt-2">Maximum
                  <input type="range" {...BUDGET_LIMITS} value={prefs.budgetMax} onChange={(e) => set({ budgetMax: Math.max(Number(e.target.value), prefs.budgetMin + BUDGET_LIMITS.step) })} className="w-full accent-[#0b4bd6]" />
                </label>
              </section>
            )}

            {step === 3 && (
              <section>
                <h2 className="text-xl font-extrabold text-[#0b1f4f] mt-1">Preferred course duration?</h2>
                <div className="flex flex-wrap gap-2 mt-4">
                  {['Any', 1, 2, 3].map((d) => <Choice key={d} active={prefs.duration === d} onClick={() => set({ duration: d })}>{d === 'Any' ? 'Any' : `${d} Year${d > 1 ? 's' : ''}`}</Choice>)}
                </div>
              </section>
            )}

            {step === 4 && (
              <section>
                <h2 className="text-xl font-extrabold text-[#0b1f4f] mt-1">How do you want to learn?</h2>
                <div className="flex flex-wrap gap-2 mt-4">
                  {['Any', '100% Online', 'Blended', 'On Campus'].map((m) => <Choice key={m} active={prefs.mode === m} onClick={() => set({ mode: m })}>{m}</Choice>)}
                </div>
              </section>
            )}

            {step === 5 && (
              <section>
                <h2 className="text-xl font-extrabold text-[#0b1f4f] mt-1">What matters most to you?</h2>
                <p className="text-sm text-slate-500 mt-1 mb-4">Select up to 3. Your picks get more weight in the score.</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {PRIORITIES.map((p) => {
                    const on = prefs.priorities.includes(p.id);
                    const disabled = !on && prefs.priorities.length >= 3;
                    return (
                      <label key={p.id} className={`flex items-center gap-3 px-4 py-3 rounded-lg border text-[13px] font-semibold cursor-pointer ${on ? 'border-[#0b4bd6] bg-blue-50 text-[#0b1f4f]' : 'border-slate-200 text-slate-700'} ${disabled ? 'opacity-40 cursor-not-allowed' : 'hover:border-[#0b4bd6]'}`}>
                        <input type="checkbox" checked={on} disabled={disabled} onChange={() => togglePriority(p.id)} className="w-4 h-4 accent-[#0b4bd6]" />
                        {p.label}
                      </label>
                    );
                  })}
                </div>
              </section>
            )}

            {step === 6 && (
              <section>
                <h2 className="text-xl font-extrabold text-[#0b1f4f] mt-1">Preferred university location?</h2>
                <p className="text-sm text-slate-500 mt-1 mb-4">Used only as a tie-breaker.</p>
                <select value={prefs.location} onChange={(e) => set({ location: e.target.value })} className="w-full sm:w-72 px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-hidden focus:border-[#0b4bd6]">
                  <option>Any</option>
                  {STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </section>
            )}

            {step === 7 && (
              <section>
                <h2 className="text-xl font-extrabold text-[#0b1f4f] mt-1">What is your career goal?</h2>
                <div className="grid sm:grid-cols-2 gap-2 mt-4">
                  {GOALS.map((g) => (
                    <button key={g} type="button" onClick={() => set({ goal: g })}
                      className={`text-left px-4 py-3 rounded-lg border text-[13px] font-semibold cursor-pointer ${prefs.goal === g ? 'border-[#0b4bd6] bg-blue-50 text-[#0b1f4f]' : 'border-slate-200 text-slate-700 hover:border-[#0b4bd6]'}`}>{g}</button>
                  ))}
                </div>
              </section>
            )}

            <div className="flex items-center justify-between mt-8 pt-5 border-t border-slate-100">
              <button type="button" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 disabled:opacity-40 cursor-pointer hover:border-[#0b4bd6]">
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              {last ? (
                <button type="button" onClick={finish} className="flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0b2a6f] hover:bg-[#0a2259] text-white text-sm font-bold cursor-pointer">
                  <Sparkles className="w-4 h-4" /> Find My Best Match
                </button>
              ) : (
                <button type="button" onClick={() => setStep((s) => s + 1)} className="flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#0b3fbf] hover:bg-[#0a3498] text-white text-sm font-bold cursor-pointer">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <aside className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-[14px] font-extrabold text-[#0b1f4f] mb-3">Why take the quiz?</h3>
            <ul className="space-y-3 text-[13px] text-slate-700">
              <li className="flex gap-2.5"><Target className="w-4 h-4 text-[#0b4bd6] shrink-0 mt-0.5" /> Get personalized recommendations</li>
              <li className="flex gap-2.5"><Clock className="w-4 h-4 text-[#0b4bd6] shrink-0 mt-0.5" /> Save time &amp; compare the right options</li>
              <li className="flex gap-2.5"><BarChart3 className="w-4 h-4 text-[#0b4bd6] shrink-0 mt-0.5" /> Based on real data &amp; student reviews</li>
              <li className="flex gap-2.5"><ShieldCheck className="w-4 h-4 text-[#0b4bd6] shrink-0 mt-0.5" /> Your answers stay on this device</li>
            </ul>
            {preferences && <Link to="/recommendations" className="mt-4 block text-center text-xs font-bold text-[#0b4bd6] hover:underline">Skip to my last results →</Link>}
          </aside>
        </div>
      </div>

      <Footer />
      <CounsellingModal />
      <AuthModal />
    </div>
  );
}
