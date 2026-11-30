import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Star, X, ChevronRight, Share2, Download, MapPin, Search, Heart, ArrowRight, Plus, BadgeCheck, MessageCircle,
  Phone, Lock, ChevronDown, GraduationCap, Building2, ShieldCheck, TrendingUp, Users, Trophy, FileText, Check, Sparkles, Target, SlidersHorizontal,
} from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import CounsellingModal from '../components/CounsellingModal';
import AuthModal from '../components/AuthModal';
import CityModal from '../components/CityModal';
import EnquiryModal from '../components/EnquiryModal';
import MatchRing, { MatchChip } from '../components/MatchRing';
import { CompareActionBar } from '../components/StickyActionBar';
import { CollegeLogo } from '../components/TopColleges';
import { useAuth } from '../context/AuthContext';
import { getColleges, compareColleges } from '../services/api';
import { BRAND, whatsappLink } from '../config/brand';
import { formatINR, formatLPA, numberFrom, approvalLabels, safeHref } from '../utils/college';
import { computeMatch, hasPreferences, pickOffering, feeFor, emiFor, offersCourse } from '../utils/matchScore';

const VERDICTS = [
  { label: 'Best Overall', tone: 'bg-amber-50 text-amber-700' },
  { label: 'Best for Placements', tone: 'bg-blue-50 text-blue-700' },
  { label: 'Best Value for Money', tone: 'bg-violet-50 text-violet-700' },
  { label: 'Best for Industry Exposure', tone: 'bg-emerald-50 text-emerald-700' },
];

const FEE_MIN = 20000;
const FEE_MAX = 3000000;
const EMPTY_FILTERS = { types: [], feeMin: FEE_MIN, feeMax: FEE_MAX, duration: 'All', modes: [], accreds: [] };
const TYPE_OPTIONS = ['Private', 'Deemed', 'State Private', 'Central'];
const MODE_OPTIONS = ['100% Online', 'Blended'];
const ACCRED_OPTIONS = [['UGC', 'UGC Entitled'], ['AICTE', 'AICTE Approved'], ['NAAC', 'NAAC Accredited'], ['NBA', 'NBA Accredited']];

function Stars({ value, size = 'w-3.5 h-3.5' }) {
  return (
    <span className="inline-flex text-amber-400">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`${size} ${n <= Math.round(value) ? 'fill-amber-400' : 'text-slate-200'}`} />)}
    </span>
  );
}

const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

// ---- values shown in the table for one college --------------------------
function describe(college, courseName) {
  const cc = pickOffering(college, courseName);
  const matchesCourse = !!cc && (!courseName || (cc.course?.name || '').toLowerCase().includes(courseName.toLowerCase()));
  const stats = college.placementStats || {};
  const fee = feeFor(college, courseName);
  const avg = stats.average ?? cc?.averagePackage ?? college.averagePackage;
  const high = stats.highest ?? cc?.highestPackage ?? college.highestPackage;
  const years = parseFloat(cc?.duration);
  return {
    cc, matchesCourse,
    type: college.universityType ? `${college.universityType} ${/univ|institute/i.test(college.universityType) ? '' : 'University'}`.trim() : '—',
    approvals: approvalLabels(college),
    fee, emi: emiFor(fee),
    duration: cc?.duration ? `${cc.duration}${years ? ` (${Math.round(years * 2)} Semesters)` : ''}` : '—',
    eligibility: cc?.eligibility || '—',
    admission: (college.admissionProcess || '').split(/[.\n]/)[0].trim().slice(0, 80) || 'Online Application',
    avg, high, avgNum: numberFrom(avg),
    rate: stats.rate,
    recruiters: (college.recruiters || []).slice(0, 4),
    recruitersCount: stats.recruitersCount || (college.recruiters || []).length,
    mode: college.learningMode || cc?.mode || '—',
    ranking: college.rankingText || (college.nirfRanking ? `#${college.nirfRanking} NIRF` : '—'),
    usp: (college.highlights || [])[0] || '—',
    review: (college.collegeReviews || [])[0] || null,
  };
}

export default function ComparePage() {
  const [searchParams] = useSearchParams();
  const {
    compareList, setCompareList, removeFromCompare, addToCompare, clearCompare, wishlist, toggleWishlist,
    setCounsellingModalOpen, preferences, compareUnlocked, openCompareGate,
  } = useAuth();

  const [details, setDetails] = useState({});
  const [pool, setPool] = useState([]);
  const [courseName, setCourseName] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedFilter, setSavedFilter] = useState(false);

  const quizDone = hasPreferences(preferences);

  // Opening this page needs the one-time enquiry form (see CompareGateModal); shared links wait for it too.
  useEffect(() => {
    if (!compareUnlocked) { openCompareGate(); return; }
    const ids = searchParams.get('ids');
    if (!ids) return;
    compareColleges(ids).then((res) => {
      if (res?.success && res.colleges?.length) setCompareList(res.colleges.slice(0, 4));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareUnlocked]);

  useEffect(() => {
    getColleges({ limit: 100, sortBy: 'rating' }).then((res) => setPool(res?.colleges || []));
    try {
      const saved = JSON.parse(localStorage.getItem('shikhar360_compare_filters') || 'null');
      if (saved) { setFilters({ ...EMPTY_FILTERS, ...saved }); setSavedFilter(true); }
    } catch { /* ignore corrupt saved filter */ }
  }, []);

  const idKey = compareList.map((c) => c.id).join(',');
  useEffect(() => {
    if (!idKey) { setDetails({}); return; }
    compareColleges(idKey).then((res) => {
      if (res?.success) setDetails(Object.fromEntries((res.colleges || []).map((c) => [c.id, c])));
    });
  }, [idKey]);

  const colleges = useMemo(() => compareList.map((c) => ({ ...c, ...(details[c.id] || {}) })), [compareList, details]);

  // Every course name offered by any known college (for the course dropdown / chips).
  const allCourses = useMemo(() => {
    const counts = new Map();
    [...pool, ...colleges].forEach((c) => new Set((c.collegeCourses || []).map((o) => o.course?.name).filter(Boolean)).forEach((n) => counts.set(n, (counts.get(n) || 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
  }, [pool, colleges]);

  useEffect(() => {
    if (!courseName && allCourses.length) setCourseName(preferences?.course && allCourses.includes(preferences.course) ? preferences.course : allCourses[0]);
  }, [allCourses, courseName, preferences]);

  const rows = useMemo(() => colleges.map((c) => ({ college: c, d: describe(c, courseName), m: quizDone ? computeMatch(c, { ...preferences, course: courseName || preferences.course }) : null })), [colleges, courseName, quizDone, preferences]);

  const verdicts = useMemo(() => {
    if (rows.length < 2) return {};
    const best = (score, lowest = false) => {
      const valid = rows.filter((r) => score(r) > 0);
      if (!valid.length) return null;
      return valid.reduce((a, b) => ((lowest ? score(b) < score(a) : score(b) > score(a)) ? b : a)).college.id;
    };
    const winners = [
      best((r) => Number(r.college.rating) || 0), best((r) => r.d.avgNum), best((r) => r.d.fee, true),
      best((r) => r.d.recruitersCount || numberFrom(r.d.high)),
    ];
    const out = {};
    winners.forEach((id, i) => { if (id != null && out[id] === undefined) out[id] = VERDICTS[i]; });
    return out;
  }, [rows]);

  const ranked = useMemo(() => (quizDone ? [...rows].sort((a, b) => b.m.score - a.m.score) : []), [rows, quizDone]);
  const bestRow = ranked[0];

  // ---- advanced filter over the whole college pool -----------------------
  const filtered = useMemo(() => pool.filter((c) => {
    if (courseName && !offersCourse(c, courseName)) return false;
    if (filters.types.length && !filters.types.some((t) => (c.universityType || '').toLowerCase().includes(t.toLowerCase()))) return false;
    const fee = feeFor(c, courseName);
    if (fee && (fee < filters.feeMin || (filters.feeMax < FEE_MAX && fee > filters.feeMax))) return false;
    if (filters.duration !== 'All') {
      const y = parseFloat(pickOffering(c, courseName)?.duration);
      if (!y) return false;
      if (filters.duration === '4+' ? y < 4 : Math.round(y) !== Number(filters.duration)) return false;
    }
    if (filters.modes.length) {
      const learning = `${c.learningMode || ''} ${pickOffering(c, courseName)?.mode || ''}`.toLowerCase();
      const ok = filters.modes.some((m) => (m === '100% Online' ? learning.includes('online') : /blend|part|hybrid/.test(learning)));
      if (!ok) return false;
    }
    if (filters.accreds.length) {
      const text = `${approvalLabels(c).join(' ')} ${c.approvalsText || ''}`.toUpperCase();
      if (!filters.accreds.every((a) => text.includes(a))) return false;
    }
    return true;
  }), [pool, courseName, filters]);

  const setF = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const filtersActive = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const saveFilter = () => { localStorage.setItem('shikhar360_compare_filters', JSON.stringify(filters)); setSavedFilter(true); };

  // ---- misc actions ------------------------------------------------------
  const allSaved = compareList.length > 0 && compareList.every((c) => wishlist.some((w) => w.id === c.id));
  const handleSave = () => compareList.forEach((c) => { if (!wishlist.some((w) => w.id === c.id)) toggleWishlist(c); });
  const shareUrl = `${window.location.origin}/compare?ids=${compareList.map((c) => c.id).join(',')}`;
  const handleShare = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'College comparison', url: shareUrl });
      else { await navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* user cancelled */ }
  };
  const fees = rows.map((r) => r.d.fee).filter(Boolean);
  const saving = fees.length > 1 ? Math.max(...fees) - Math.min(...fees) : 0;
  const lastUpdated = colleges.map((c) => new Date(c.updatedAt || 0).getTime()).reduce((a, b) => Math.max(a, b), 0);

  if (!compareUnlocked) {
    return (
      <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
        <Header />
        <WhatsAppTab />
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <span className="w-14 h-14 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center mx-auto"><Lock className="w-7 h-7" /></span>
            <h1 className="mt-4 text-xl font-extrabold text-[#0b1f4f]">Compare colleges side by side</h1>
            <p className="mt-2 text-sm text-slate-600">Fill a quick enquiry form once to unlock comparison of fees, placements, reviews and more.</p>
            <button type="button" onClick={openCompareGate} className="mt-5 px-6 py-3 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-bold cursor-pointer">Fill Enquiry &amp; Unlock</button>
            <Link to="/colleges" className="mt-3 block text-xs font-semibold text-[#0b4bd6] hover:underline">Browse colleges instead</Link>
          </div>
        </div>
        <Footer />
        <CounsellingModal />
        <AuthModal />
        <CityModal />
      </div>
    );
  }

  const cols = `80px 118px repeat(${Math.max(rows.length, 1)}, minmax(165px, 1fr))${rows.length < 4 ? ' 130px' : ''}`;

  // group = rail label (shown on the first row of a group)
  const Row = ({ group, icon: Icon, label, sub, children, highlight }) => (
    <div className={`grid border-t border-slate-200 ${highlight ? 'bg-emerald-50/40' : ''}`} style={{ gridTemplateColumns: cols }}>
      <div className="px-2 py-3 text-[10.5px] font-bold text-[#0b4bd6] leading-tight flex items-start gap-1.5">
        {group && <>{Icon && <Icon className="w-4 h-4 shrink-0" />}<span>{group}</span></>}
      </div>
      <div className="px-2 py-3 text-[11.5px] font-bold text-slate-800 leading-snug">{label}{sub && <div className="font-medium text-slate-500 mt-0.5">{sub}</div>}</div>
      {rows.map((r) => <div key={r.college.id} className="px-3 py-3 text-[11.5px] text-slate-800 leading-snug">{children(r)}</div>)}
      {rows.length < 4 && <div />}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />

      <div className="max-w-[1500px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 flex-1">
        <nav className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-3">
          <Link to="/" className="hover:text-[#0b4bd6]">Home</Link><ChevronRight className="w-3 h-3" />
          <Link to="/compare" className="hover:text-[#0b4bd6]">Compare</Link><ChevronRight className="w-3 h-3" />
          {courseName && <><Link to={`/colleges?category=${encodeURIComponent(courseName)}`} className="hover:text-[#0b4bd6]">{courseName} Colleges</Link><ChevronRight className="w-3 h-3" /></>}
          <span className="text-slate-700">Compare Colleges</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h1 className="text-[26px] font-extrabold text-[#0b1f4f] leading-tight">Compare {courseName ? `${courseName} ` : ''}Colleges</h1>
            <p className="text-[13px] text-slate-600 mt-1">Choose up to 4 colleges/universities to compare and find the best for you</p>
          </div>
          {compareList.length > 0 && (
            <div className="flex items-center gap-2 print:hidden">
              <button type="button" onClick={handleShare} className="flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-[12px] font-semibold text-slate-700 hover:border-[#0b4bd6] cursor-pointer"><Share2 className="w-4 h-4" /> {copied ? 'Link copied!' : 'Share Comparison'}</button>
              <button type="button" onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-[12px] font-semibold text-slate-700 hover:border-[#0b4bd6] cursor-pointer"><Download className="w-4 h-4" /> Download PDF</button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[250px_minmax(0,1fr)_270px] gap-4 items-start">

          {/* ================= Left: advanced filters ================= */}
          <aside className="bg-white rounded-xl border border-slate-200 p-4 space-y-4 print:hidden">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-extrabold text-[#0b1f4f] flex items-center gap-1.5"><SlidersHorizontal className="w-4 h-4" /> Advanced Filters</h3>
              <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} disabled={!filtersActive} className="text-[11px] font-semibold text-[#0b4bd6] hover:underline disabled:text-slate-300 cursor-pointer">Reset All</button>
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-slate-800 mb-1.5">Course</h4>
              <div className="relative">
                <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0b4bd6]" />
                <select value={courseName} onChange={(e) => setCourseName(e.target.value)} className="w-full appearance-none pl-9 pr-8 py-2.5 border border-slate-300 rounded-md text-[12px] bg-white focus:outline-hidden focus:border-[#0b4bd6]">
                  {allCourses.length === 0 && <option value="">All courses</option>}
                  {allCourses.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-slate-800 mb-1.5">University Type</h4>
              <label className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.types.length === 0} onChange={() => setF({ types: [] })} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> All</label>
              {TYPE_OPTIONS.map((t) => (
                <label key={t} className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.types.includes(t)} onChange={() => setF({ types: toggleIn(filters.types, t) })} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> {t}</label>
              ))}
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-slate-800 mb-1">Fee Range <span className="font-medium text-slate-500">(Total Program Fee)</span></h4>
              <input type="range" min={FEE_MIN} max={FEE_MAX} step={20000} value={filters.feeMin} onChange={(e) => setF({ feeMin: Math.min(Number(e.target.value), filters.feeMax - 20000) })} className="w-full accent-[#0b4bd6]" aria-label="Minimum fee" />
              <input type="range" min={FEE_MIN} max={FEE_MAX} step={20000} value={filters.feeMax} onChange={(e) => setF({ feeMax: Math.max(Number(e.target.value), filters.feeMin + 20000) })} className="w-full accent-[#0b4bd6] -mt-1" aria-label="Maximum fee" />
              <div className="flex justify-between text-[11px] text-slate-600"><span>{formatINR(filters.feeMin)}</span><span>{formatINR(filters.feeMax)}{filters.feeMax >= FEE_MAX ? '+' : ''}</span></div>
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-slate-800 mb-1.5">Duration</h4>
              <div className="flex flex-wrap gap-1.5">
                {['All', '1', '2', '3', '4+'].map((d) => (
                  <button key={d} type="button" onClick={() => setF({ duration: d })} className={`px-3 py-1.5 rounded border text-[11.5px] font-semibold cursor-pointer ${filters.duration === d ? 'bg-[#0b3fbf] text-white border-[#0b3fbf]' : 'bg-white text-slate-700 border-slate-300 hover:border-[#0b4bd6]'}`}>
                    {d === 'All' ? 'All' : d === '4+' ? '4 Years+' : `${d} Year${d > 1 ? 's' : ''}`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-slate-800 mb-1.5">Learning Mode</h4>
              <label className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.modes.length === 0} onChange={() => setF({ modes: [] })} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> All</label>
              {MODE_OPTIONS.map((m) => (
                <label key={m} className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.modes.includes(m)} onChange={() => setF({ modes: toggleIn(filters.modes, m) })} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> {m}</label>
              ))}
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-slate-800 mb-1.5">Accreditations</h4>
              {ACCRED_OPTIONS.map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.accreds.includes(key)} onChange={() => setF({ accreds: toggleIn(filters.accreds, key) })} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> {label}</label>
              ))}
            </div>

            <button type="button" onClick={() => setPickerOpen(true)} className="w-full py-2.5 rounded-md bg-[#0b2a6f] hover:bg-[#0a2259] text-white text-[12.5px] font-bold cursor-pointer">
              Apply Filters ({filtered.length} Results)
            </button>
            <button type="button" onClick={saveFilter} className="w-full py-2 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50 cursor-pointer">{savedFilter ? 'Filter Saved ✓' : 'Save Filter'}</button>
          </aside>

          {/* ================= Center ================= */}
          <main className="min-w-0 space-y-3">

            {/* Smart recommendations / quiz CTA */}
            {compareList.length > 0 && (quizDone ? (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-[#0b4bd6]" />
                  <h3 className="text-[14px] font-extrabold text-[#0b1f4f]">Smart Recommendations <span className="text-[11px] font-medium text-slate-500">(Based on your preferences)</span></h3>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_240px] gap-3">
                  <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-2">
                    {ranked.map((r, i) => (
                      <div key={r.college.id} className={`rounded-lg border p-2.5 ${i === 0 ? 'bg-amber-50/60 border-amber-200' : 'bg-white border-slate-200'}`}>
                        <div className="flex items-center justify-between mb-1.5">
                          {i === 0 ? <span className="text-[10px] font-extrabold text-emerald-700">★ Best Match</span> : <span className="w-5 h-5 rounded-full border border-slate-300 text-[10px] font-bold flex items-center justify-center text-slate-600">{i + 1}</span>}
                          <button type="button" onClick={() => removeFromCompare(r.college.id)} className="text-slate-400 hover:text-rose-500 cursor-pointer" title="Remove"><X className="w-3.5 h-3.5" /></button>
                        </div>
                        <div className="flex items-center gap-2">
                          <CollegeLogo college={r.college} size={32} className="border border-slate-200" />
                          <div className="min-w-0 flex-1"><div className="text-[11.5px] font-bold text-slate-900 leading-tight line-clamp-2">{r.college.name}</div><div className="text-[10px] text-slate-500 truncate">{[r.college.city, r.college.state].filter(Boolean).join(', ')}</div></div>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <MatchRing score={r.m.score} size={50} stroke={5} showCaption={false} />
                          <MatchChip score={r.m.score} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <h4 className="text-[12px] font-extrabold text-[#0b1f4f] mb-1.5">Why these recommendations?</h4>
                    <ul className="space-y-1 text-[11px] text-slate-700">
                      {['Based on your preferred budget', 'Career goals & placement expectations', 'Learning mode & flexibility', 'Top recruiters & reviews'].map((t) => <li key={t} className="flex gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={3} />{t}</li>)}
                    </ul>
                    <Link to="/quiz" className="mt-2 block text-center py-1.5 rounded border border-slate-300 text-[11.5px] font-bold text-slate-700 hover:border-[#0b4bd6]">Edit Preferences</Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-r from-[#0b2a6f] to-[#1d4ed8] rounded-xl p-4 text-white flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3"><Target className="w-8 h-8 text-amber-300" /><div><div className="text-[14px] font-extrabold">See your Best Match Score for each college</div><div className="text-[12px] text-blue-100">Take the 1-minute preference quiz — we'll rank these colleges for you.</div></div></div>
                <Link to="/quiz" className="px-5 py-2.5 rounded-md bg-[#f97316] hover:bg-[#ea580c] text-[13px] font-bold">Take the Quiz</Link>
              </div>
            ))}

            {compareList.length === 0 ? (
              <div className="bg-white rounded-xl p-12 text-center border border-slate-200">
                <h3 className="text-base font-bold text-slate-800 mb-2">No colleges selected for comparison</h3>
                <p className="text-xs text-slate-500 mb-6">Use the filters on the left to find colleges, then add up to 4 to compare side by side.</p>
                <div className="flex justify-center gap-3">
                  <button type="button" onClick={() => setPickerOpen(true)} className="px-5 py-2.5 bg-[#0b4bd6] text-white rounded-md text-xs font-bold cursor-pointer">Find colleges to compare</button>
                  <Link to="/colleges" className="px-5 py-2.5 border border-slate-300 rounded-md text-xs font-bold text-slate-700 inline-flex items-center gap-2">Browse all <ArrowRight className="w-3.5 h-3.5" /></Link>
                </div>
              </div>
            ) : (
              <>
                {!quizDone && (
                  <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(rows.length, 4)}, minmax(0, 1fr))` }}>
                    {rows.map(({ college: c }) => (
                      <div key={c.id} className="relative bg-white rounded-xl border border-slate-200 p-3">
                        <div className="flex items-center gap-2.5">
                          <CollegeLogo college={c} size={42} className="border border-slate-200" />
                          <div className="min-w-0"><Link to={`/colleges/${c.slug}`} className="text-[12.5px] font-bold text-[#0b1f4f] hover:underline leading-tight line-clamp-2">{c.name}</Link>
                            <p className="flex items-center gap-1 text-[10.5px] text-slate-500"><MapPin className="w-3 h-3" />{[c.city, c.state].filter(Boolean).join(', ')}</p></div>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /><b>{Number(c.rating || 0).toFixed(1)}</b><span className="text-slate-400">({(c.reviewCount || 0).toLocaleString('en-IN')})</span></span>
                          <button type="button" onClick={() => removeFromCompare(c.id)} className="flex items-center gap-1 text-rose-500 font-semibold hover:underline cursor-pointer print:hidden"><X className="w-3 h-3" /> Remove</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
                    <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Comparing {rows.length} {rows.length === 1 ? 'University' : 'Universities'}{courseName ? ` — ${courseName}` : ''}</h3>
                    <button type="button" onClick={clearCompare} className="text-[11px] font-semibold text-[#0b4bd6] hover:underline cursor-pointer print:hidden">Clear All</button>
                  </div>
                  <div className="overflow-x-auto">
                    <div style={{ minWidth: 198 + rows.length * 165 + (rows.length < 4 ? 130 : 0) }}>
                      {/* header: college + visit website + add more */}
                      <div className="grid" style={{ gridTemplateColumns: cols }}>
                        <div className="px-2 py-3 col-span-2 text-[12px] font-extrabold text-[#0b1f4f] self-end">Key Parameters</div>
                        {rows.map(({ college: c }, i) => {
                          const site = safeHref(c.website);
                          const isBest = quizDone && bestRow?.college.id === c.id;
                          return (
                            <div key={c.id} className="relative px-3 py-3 text-center">
                              {isBest && <span className="absolute top-0 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-b bg-amber-400 text-white text-[9px] font-extrabold">BEST MATCH</span>}
                              <button type="button" onClick={() => removeFromCompare(c.id)} className="absolute top-2 right-2 text-slate-400 hover:text-rose-500 cursor-pointer print:hidden" title="Remove"><X className="w-3.5 h-3.5" /></button>
                              <div className="flex flex-col items-center gap-1.5 pt-2">
                                <CollegeLogo college={c} size={40} className="border border-slate-200" />
                                <Link to={`/colleges/${c.slug}`} className="text-[12px] font-bold text-[#0b1f4f] hover:underline leading-tight line-clamp-2">{c.name}</Link>
                                <span className="text-[10px] text-slate-400">#{i + 1}</span>
                              </div>
                              {site ? (
                                <a href={site} target="_blank" rel="noreferrer" className="mt-1.5 inline-block px-4 py-1.5 border border-[#0b4bd6] text-[#0b4bd6] rounded text-[11px] font-semibold hover:bg-blue-50">Visit Website ↗</a>
                              ) : (
                                <Link to={`/colleges/${c.slug}`} className="mt-1.5 inline-block px-4 py-1.5 border border-[#0b4bd6] text-[#0b4bd6] rounded text-[11px] font-semibold hover:bg-blue-50">View Profile</Link>
                              )}
                            </div>
                          );
                        })}
                        {rows.length < 4 && (
                          <div className="p-2 print:hidden">
                            <button type="button" onClick={() => setPickerOpen(true)} className="w-full h-full min-h-[110px] rounded-lg border border-slate-300 flex flex-col items-center justify-center gap-1 text-[12px] font-semibold text-slate-700 hover:border-[#0b4bd6] cursor-pointer">
                              <span className="w-9 h-9 rounded-full border border-[#0b4bd6] text-[#0b4bd6] flex items-center justify-center"><Plus className="w-5 h-5" /></span>
                              Add More<span className="text-[10px] font-medium text-slate-400">(Max. 4)</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {quizDone && (
                        <Row group="Best Match" icon={Trophy} label="Best Match Score" highlight>
                          {({ m }) => <span className="inline-flex items-center gap-2"><span className="text-[14px] font-extrabold text-emerald-600">{m.score}%</span><MatchChip score={m.score} /></span>}
                        </Row>
                      )}

                      <Row group="Overview" icon={Building2} label="University Type">{({ d }) => d.type}</Row>
                      <Row label="Est. Year">{({ college }) => college.establishedYear || '—'}</Row>
                      <Row label="UGC / AICTE">
                        {({ d }) => d.approvals.length ? <div className="flex flex-wrap gap-x-2 gap-y-1">{d.approvals.map((a) => <span key={a} className="inline-flex items-center gap-1"><BadgeCheck className="w-3.5 h-3.5 text-amber-500" />{a}</span>)}</div> : '—'}
                      </Row>
                      <Row label="Total Program Fee">
                        {({ d, college }) => d.fee ? (<><div className="text-[13px] font-extrabold text-slate-900">{formatINR(d.fee)}</div>{!d.matchesCourse && <div className="text-[10px] text-amber-600">closest course</div>}<Link to={`/colleges/${college.slug}/courses`} className="text-[#0b4bd6] font-semibold hover:underline">Fee Details</Link></>) : '—'}
                      </Row>
                      <Row label="EMI Options">{({ d }) => d.emi ? <><div className="font-semibold">{formatINR(d.emi)} /month*</div><div className="text-slate-500">for 24 months</div></> : '—'}</Row>
                      <Row label="Duration">{({ d }) => d.duration}</Row>
                      <Row label="Eligibility">{({ d }) => d.eligibility}</Row>
                      <Row label="Admission Process">{({ d }) => d.admission}</Row>

                      <Row group="Placements" icon={TrendingUp} label="Highest Package">{({ d }) => formatLPA(d.high) || '—'}</Row>
                      <Row label="Average Package">{({ d }) => formatLPA(d.avg) || '—'}</Row>
                      <Row label="Placement Rate">{({ d }) => (d.rate != null ? <span className="font-bold text-emerald-600">{d.rate}%</span> : '—')}</Row>
                      <Row label="Top Recruiters">
                        {({ d }) => d.recruiters.length ? <><div className="flex flex-wrap gap-x-2.5 gap-y-1 font-bold text-slate-700">{d.recruiters.map((n) => <span key={n}>{n}</span>)}</div>{d.recruitersCount > d.recruiters.length && <div className="text-[#0b4bd6] mt-1">+ {d.recruitersCount - d.recruiters.length} More</div>}</> : '—'}
                      </Row>

                      <Row group="Learning & Faculty" icon={Users} label="Learning Mode">{({ d }) => d.mode}</Row>
                      <Row label="Student Rating">{({ college }) => <div className="flex items-center gap-1.5"><Stars value={college.rating || 0} /><span className="font-semibold">{Number(college.rating || 0).toFixed(1)}/5</span><span className="text-slate-400">({(college.reviewCount || 0).toLocaleString('en-IN')})</span></div>}</Row>

                      <Row group="Rankings" icon={Trophy} label="Rankings">{({ d }) => d.ranking}</Row>
                      <Row group="Eligibility" icon={FileText} label="USP / Highlights">{({ d }) => d.usp}</Row>

                      <Row group="Student Reviews" icon={Star} label="Student Reviews">
                        {({ d, college }) => d.review ? (
                          <div><div className="font-bold">{d.review.studentName}</div><div className="flex items-center gap-1 my-0.5"><Stars value={d.review.rating} size="w-3 h-3" /><span className="text-[10.5px]">{Number(d.review.rating).toFixed(1)}</span></div><p className="text-slate-600 line-clamp-2">{d.review.content}</p><Link to={`/colleges/${college.slug}/reviews`} className="text-[#0b4bd6] font-semibold hover:underline">Read Reviews</Link></div>
                        ) : <Link to={`/colleges/${college.slug}/reviews`} className="text-[#0b4bd6] font-semibold hover:underline">Read Reviews</Link>}
                      </Row>
                      <Row group="Verdict" icon={ShieldCheck} label="Compare Verdict">
                        {({ college }) => verdicts[college.id] ? <span className={`inline-block px-3 py-1.5 rounded-md text-[11.5px] font-bold ${verdicts[college.id].tone}`}>{verdicts[college.id].label}</span> : <span className="text-slate-400">—</span>}
                      </Row>
                    </div>
                  </div>
                </div>

                <p className="text-[10.5px] text-slate-500">* EMI options are indicative (total fee ÷ 24) and may vary. Fees are subject to change — please verify with the university before applying.
                  {lastUpdated > 0 && <span className="ml-2">Last updated: {new Date(lastUpdated).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>}</p>
              </>
            )}
          </main>

          {/* ================= Right ================= */}
          <aside className="space-y-3 print:hidden">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-3"><h3 className="text-[13px] font-extrabold text-slate-900">Your Comparison ({compareList.length}/4)</h3><button type="button" onClick={clearCompare} className="text-[11px] font-semibold text-[#0b4bd6] hover:underline cursor-pointer">Clear All</button></div>
              <div className="space-y-2">
                {compareList.length === 0 && <p className="text-[11.5px] text-slate-400">Nothing added yet.</p>}
                {compareList.map((c) => (
                  <div key={c.id} className="flex items-center gap-2.5 bg-slate-50 rounded-lg px-2.5 py-2">
                    <CollegeLogo college={c} size={30} className="border border-slate-200" />
                    <span className="flex-1 text-[11.5px] font-semibold text-slate-800 leading-tight line-clamp-2">{c.name}</span>
                    <button type="button" onClick={() => removeFromCompare(c.id)} className="text-slate-400 hover:text-rose-500 cursor-pointer" title="Remove"><X className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
              {compareList.length < 4 && <button type="button" onClick={() => setPickerOpen(true)} className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 border border-[#0b4bd6] text-[#0b4bd6] rounded-md text-[12px] font-semibold hover:bg-blue-50 cursor-pointer"><Plus className="w-3.5 h-3.5" /> Add More Colleges</button>}
            </div>

            {allCourses.length > 1 && (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-[13px] font-extrabold text-slate-900 mb-2">Compare Other Courses</h3>
                <div className="flex flex-wrap gap-2">
                  {allCourses.filter((n) => n !== courseName).slice(0, 8).map((n) => <button key={n} type="button" onClick={() => setCourseName(n)} className="px-3 py-1.5 rounded border border-[#c9dbff] bg-[#f3f7ff] text-[#0b4bd6] text-[11.5px] font-semibold hover:bg-blue-100 cursor-pointer">{n}</button>)}
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-[13px] font-extrabold text-slate-900">Save &amp; Shortlist</h3>
              <p className="text-[11.5px] text-slate-500 mt-0.5 mb-3">Save these universities to your shortlist</p>
              <button type="button" onClick={handleSave} disabled={!compareList.length} className="w-full flex items-center justify-center gap-2 py-2 border border-[#0b4bd6] text-[#0b4bd6] rounded-md text-[12px] font-bold hover:bg-blue-50 disabled:opacity-40 cursor-pointer"><Heart className={`w-4 h-4 ${allSaved ? 'fill-[#0b4bd6]' : ''}`} /> {allSaved ? 'Saved' : 'Save Comparison'}</button>
              <p className="mt-2 text-[11px] text-slate-500">Saved in “My Shortlist” ({wishlist.length})</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-[13px] font-extrabold text-slate-900">Need Expert Advice?</h3>
              <p className="text-[11.5px] text-slate-500 mt-0.5 mb-3">Our education experts are here to help you.</p>
              <button type="button" onClick={() => setCounsellingModalOpen(true)} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-md bg-[#f97316] hover:bg-[#ea580c] text-white text-[12.5px] font-bold cursor-pointer"><Phone className="w-4 h-4" /> Talk to Counsellor</button>
              <a href={whatsappLink('Hi Shikhar360, I want help comparing colleges.')} target="_blank" rel="noreferrer" className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-md bg-[#17a34a] hover:bg-[#12883e] text-white text-[12.5px] font-bold"><MessageCircle className="w-4 h-4" /> Chat on WhatsApp</a>
              <p className="mt-2 text-[10.5px] text-slate-400 text-center">{BRAND.phone} · Mon–Sat 10 AM–7 PM</p>
            </div>
          </aside>
        </div>
      </div>

      <CompareActionBar
        count={compareList.length}
        courseName={courseName}
        best={quizDone && bestRow ? { name: bestRow.college.name, score: bestRow.m.score } : null}
        saving={saving}
        saved={allSaved}
        onSave={handleSave}
        onShare={handleShare}
        onEnquire={() => setEnquiryOpen(true)}
      />

      <Footer />
      <CounsellingModal />
      <AuthModal />
      <CityModal />
      <EnquiryModal open={enquiryOpen} onClose={() => setEnquiryOpen(false)} courseOptions={allCourses.slice(0, 12)} />

      {pickerOpen && (
        <CollegePicker
          colleges={filtered}
          compareList={compareList}
          courseName={courseName}
          preferences={quizDone ? preferences : null}
          onAdd={addToCompare}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}

// Modal listing the filtered colleges so the student can add them to the comparison.
function CollegePicker({ colleges, compareList, courseName, preferences, onAdd, onClose }) {
  const [q, setQ] = useState('');
  const list = colleges
    .map((c) => ({ c, m: preferences ? computeMatch(c, { ...preferences, course: courseName || preferences.course }) : null }))
    .filter(({ c }) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || (c.city || '').toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.m?.score || 0) - (a.m?.score || 0) || (b.c.rating || 0) - (a.c.rating || 0));
  const full = compareList.length >= 4;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div><h3 className="text-base font-extrabold text-[#0b1f4f]">Add colleges to compare</h3><p className="text-[11.5px] text-slate-500">{list.length} results{courseName ? ` for ${courseName}` : ''} · {compareList.length}/4 selected</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="px-5 py-3 border-b border-slate-100">
          <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search college or city..." className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-md text-[13px] focus:outline-hidden focus:border-[#0b4bd6]" /></div>
        </div>
        <div className="overflow-y-auto divide-y divide-slate-100">
          {list.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No colleges match these filters. Try resetting some filters.</p>}
          {list.map(({ c, m }) => {
            const added = compareList.some((x) => x.id === c.id);
            const fee = feeFor(c, courseName);
            return (
              <div key={c.id} className="flex items-center gap-3 px-5 py-3">
                <CollegeLogo college={c} size={40} className="border border-slate-200" />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-slate-900 truncate">{c.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{[c.city, c.state].filter(Boolean).join(', ')} · ★ {Number(c.rating || 0).toFixed(1)}{fee ? ` · ${formatINR(fee)}` : ''}</div>
                </div>
                {m && <span className="text-[12px] font-extrabold text-emerald-600">{m.score}%</span>}
                <button type="button" disabled={added || full} onClick={() => onAdd(c)}
                  className={`px-4 py-1.5 rounded-md text-[12px] font-bold cursor-pointer ${added ? 'bg-emerald-50 text-emerald-700 cursor-default' : full ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-[#0b3fbf] hover:bg-[#0a3498] text-white'}`}>
                  {added ? 'Added ✓' : 'Add'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
