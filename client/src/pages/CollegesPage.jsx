import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, ChevronDown, ChevronUp, X, SlidersHorizontal, LayoutList, LayoutGrid, MapPin, BadgeCheck, Heart, Clock, GraduationCap, ShieldCheck,
  GitCompare, Trophy, Wallet, Target, Headset, ChevronRight, Sparkles,
} from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import CounsellingModal from '../components/CounsellingModal';
import AuthModal from '../components/AuthModal';
import CityModal from '../components/CityModal';
import EnquiryModal from '../components/EnquiryModal';
import { CollegeLogo } from '../components/TopColleges';
import { useAuth } from '../context/AuthContext';
import { getColleges } from '../services/api';
import { approvalLabels, formatLPA, safeHref } from '../utils/college';
import { computeMatch, feeFor, hasPreferences, matchLabel, pickOffering } from '../utils/matchScore';

const COURSES = ['MBA', 'B.Tech', 'BBA', 'MCA', 'BCA', 'B.Com', 'M.Com', 'LLB', 'B.Pharm', 'Nursing', 'B.Sc', 'MA'];
const STATES = ['Delhi', 'Gujarat', 'Haryana', 'Karnataka', 'Madhya Pradesh', 'Maharashtra', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal'];
const TYPES = ['Private', 'Deemed', 'Central', 'Autonomous'];
const LEVELS = ['UG', 'PG', 'Diploma', 'Certificate', 'PhD'];
const ACCREDS = ['UGC', 'AICTE', 'NAAC', 'NBA', 'NMC'];
// value = CollegeCourse.mode stored in the database; "offline" = regular on-campus study
const MODES = [['Online', 'Online'], ['Distance', 'Distance Learning'], ['Full Time', 'Offline / On Campus (Full Time)'], ['Part Time', 'Part Time']];
const FEE_MAX = 2000000;
const FEE_BANDS = [['0 - 5 L', 0, 500000], ['5 - 10 L', 500000, 1000000], ['10 - 20 L', 1000000, 2000000], ['20 L+', 2000000, 0]];
const NIRF_BANDS = [['1 - 50', 1, 50], ['51 - 100', 51, 100], ['101 - 200', 101, 200], ['200+', 201, 0]];
const PAGE = 20;

const lakh = (n) => (n >= 100000 ? `₹ ${(n / 100000).toFixed(2)} Lakh` : n ? `₹ ${n.toLocaleString('en-IN')}` : null);
const csv = (v) => (v ? v.split(',').filter(Boolean) : []);

function Section({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-slate-200 py-3">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center justify-between text-[13px] font-bold text-slate-900 cursor-pointer">
        {title}{open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

const selectCls = 'w-full px-3 py-2 border border-slate-300 rounded-md text-[12.5px] bg-white focus:outline-hidden focus:border-[#0b4bd6]';

export default function CollegesPage() {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const { wishlist, toggleWishlist, compareList, addToCompare, removeFromCompare, preferences, setCounsellingModalOpen } = useAuth();
  const quizDone = hasPreferences(preferences);

  // ---- filters live in the URL so results can be shared / bookmarked
  const get = (k) => sp.get(k) || '';
  const filters = {
    search: get('search'), category: get('category'), level: csv(get('level')), state: get('state'),
    types: csv(get('type') || get('universityType')), accreds: csv(get('approval')), modes: csv(get('mode')),
    minFee: get('minFee'), maxFee: get('maxFee'), minNirf: get('minNirf'), maxNirf: get('maxNirf'),
  };
  const sort = get('sort') || (quizDone ? 'match' : 'rating');
  const view = get('view') || 'list';

  const setParams = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === '' || v == null || (Array.isArray(v) && !v.length)) next.delete(k);
      else next.set(k, Array.isArray(v) ? v.join(',') : String(v));
    });
    if ('type' in patch) next.delete('universityType');
    setSp(next, { replace: true });
  };
  const toggleList = (key, list, value) => setParams({ [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] });

  const [searchText, setSearchText] = useState(filters.search);
  useEffect(() => { setSearchText(filters.search); }, [filters.search]);
  useEffect(() => {
    const t = setTimeout(() => { if (searchText !== filters.search) setParams({ search: searchText }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  // ---- data
  const [data, setData] = useState({ colleges: [], total: 0, loading: true, error: false });
  const [shown, setShown] = useState(PAGE);
  const [drawer, setDrawer] = useState(false);
  const [enquiry, setEnquiry] = useState(false);
  const apiKey = [filters.modes.join(), filters.search, filters.category, filters.level.join(), filters.state, filters.types.join(), filters.accreds.join(), filters.minFee, filters.maxFee, filters.minNirf, filters.maxNirf].join('|');

  useEffect(() => {
    let alive = true;
    setData((d) => ({ ...d, loading: true, error: false }));
    const params = { limit: 100, sortBy: 'rating' };
    if (filters.search) params.search = filters.search;
    if (filters.category) params.category = filters.category;
    if (filters.level.length) params.level = filters.level.join(',');
    if (filters.state) params.state = filters.state;
    if (filters.types.length) params.universityType = filters.types.join(',');
    if (filters.accreds.length) params.approval = filters.accreds.join(',');
    if (filters.modes.length) params.mode = filters.modes.join(',');
    ['minFee', 'maxFee', 'minNirf', 'maxNirf'].forEach((k) => { if (filters[k]) params[k] = filters[k]; });
    getColleges(params).then((res) => {
      if (!alive) return;
      setShown(PAGE);
      setData(res?.success ? { colleges: res.colleges || [], total: res.total ?? (res.colleges || []).length, loading: false, error: false } : { colleges: [], total: 0, loading: false, error: true });
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const rows = useMemo(() => {
    const list = data.colleges.map((c) => ({ c, m: quizDone ? computeMatch(c, { ...preferences, course: filters.category || preferences.course }) : null, fee: feeFor(c, filters.category) }));
    const by = {
      match: (a, b) => (b.m?.score || 0) - (a.m?.score || 0),
      rating: (a, b) => (b.c.rating || 0) - (a.c.rating || 0),
      nirf: (a, b) => (a.c.nirfRanking || 9999) - (b.c.nirfRanking || 9999),
      feeAsc: (a, b) => (a.fee || Infinity) - (b.fee || Infinity),
      feeDesc: (a, b) => (b.fee || 0) - (a.fee || 0),
    }[sort] || (() => 0);
    return [...list].sort(by);
  }, [data.colleges, sort, quizDone, preferences, filters.category]);

  const chips = [
    filters.category && ['category', filters.category, () => setParams({ category: '' })],
    ...filters.level.map((l) => ['level', l, () => toggleList('level', filters.level, l)]),
    filters.state && ['state', `Location: ${filters.state}`, () => setParams({ state: '' })],
    ...filters.modes.map((m) => ['mode', MODES.find(([v]) => v === m)?.[1] || m, () => toggleList('mode', filters.modes, m)]),
    ...filters.types.map((t) => ['type', t, () => toggleList('type', filters.types, t)]),
    ...filters.accreds.map((a) => ['approval', a, () => toggleList('approval', filters.accreds, a)]),
    (filters.minFee || filters.maxFee) && ['fee', `Fees: ${filters.minFee ? lakh(Number(filters.minFee)) : '₹0'} - ${filters.maxFee ? lakh(Number(filters.maxFee)) : 'Any'}`, () => setParams({ minFee: '', maxFee: '' })],
    (filters.minNirf || filters.maxNirf) && ['nirf', `NIRF: ${filters.minNirf || 1} - ${filters.maxNirf || '200+'}`, () => setParams({ minNirf: '', maxNirf: '' })],
    filters.search && ['search', `“${filters.search}”`, () => { setSearchText(''); setParams({ search: '' }); }],
  ].filter(Boolean);
  const clearAll = () => { setSearchText(''); setSp(new URLSearchParams(view !== 'list' ? { view } : {}), { replace: true }); };

  // ---- sticky bar actions
  const applyTarget = compareList[0] || wishlist[0];
  const applyNow = () => (applyTarget ? navigate(`/colleges/${applyTarget.slug}/apply`) : setCounsellingModalOpen(true));

  // ------------------------------------------------------------------ filter panel
  const FilterPanel = (
    <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
      <div className="flex items-center justify-between pb-2">
        <h2 className="text-[14px] font-extrabold text-[#0b1f4f]">Filters</h2>
        <button type="button" onClick={clearAll} className="text-[11.5px] font-semibold text-[#0b4bd6] hover:underline cursor-pointer">Clear All</button>
      </div>
      <Section title="Course & Program">
        <label className="block text-[11px] text-slate-500 mb-1">Select Course</label>
        <select value={filters.category} onChange={(e) => setParams({ category: e.target.value })} className={selectCls}>
          <option value="">All courses</option>{COURSES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="mt-3 text-[11px] text-slate-500 mb-1">Degree Level</div>
        {LEVELS.map((l) => (
          <label key={l} className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.level.includes(l)} onChange={() => toggleList('level', filters.level, l)} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> {l}</label>
        ))}
      </Section>
      <Section title="Study Mode (Online / Offline)">
        {MODES.map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.modes.includes(value)} onChange={() => toggleList('mode', filters.modes, value)} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> {label}</label>
        ))}
      </Section>
      <Section title="Location">
        <label className="block text-[11px] text-slate-500 mb-1">State</label>
        <select value={filters.state} onChange={(e) => setParams({ state: e.target.value })} className={selectCls}>
          <option value="">All States</option>{STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Section>
      <Section title="Fees (Total Course Fee)">
        <input type="range" min={0} max={FEE_MAX} step={50000} value={Number(filters.maxFee) || FEE_MAX} aria-label="Maximum fee"
          onChange={(e) => setParams({ maxFee: Number(e.target.value) >= FEE_MAX ? '' : e.target.value, minFee: filters.minFee })} className="w-full accent-[#0b4bd6]" />
        <div className="flex justify-between text-[10.5px] text-slate-500"><span>₹0</span><span>{filters.maxFee ? lakh(Number(filters.maxFee)) : '₹20,00,000+'}</span></div>
        <div className="grid grid-cols-4 gap-1.5 mt-2">
          {FEE_BANDS.map(([label, lo, hi]) => {
            const on = String(lo || '') === filters.minFee && String(hi || '') === filters.maxFee || (lo === 0 && !filters.minFee && String(hi) === filters.maxFee);
            return <button key={label} type="button" onClick={() => setParams({ minFee: lo || '', maxFee: hi || '' })} className={`py-1.5 rounded border text-[10.5px] font-semibold cursor-pointer ${on ? 'bg-[#0b3fbf] text-white border-[#0b3fbf]' : 'border-slate-300 text-slate-700 hover:border-[#0b4bd6]'}`}>{label}</button>;
          })}
        </div>
      </Section>
      <Section title="Ranking (NIRF)">
        <div className="grid grid-cols-4 gap-1.5">
          {NIRF_BANDS.map(([label, lo, hi]) => {
            const on = String(lo) === filters.minNirf && String(hi || '') === filters.maxNirf;
            return <button key={label} type="button" onClick={() => setParams({ minNirf: on ? '' : lo, maxNirf: on ? '' : hi || '' })} className={`py-1.5 rounded border text-[10.5px] font-semibold cursor-pointer ${on ? 'bg-[#0b3fbf] text-white border-[#0b3fbf]' : 'border-slate-300 text-slate-700 hover:border-[#0b4bd6]'}`}>{label}</button>;
          })}
        </div>
      </Section>
      <Section title="College Type" defaultOpen={false}>
        {TYPES.map((t) => <label key={t} className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.types.includes(t)} onChange={() => toggleList('type', filters.types, t)} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> {t}</label>)}
      </Section>
      <Section title="Accreditation" defaultOpen={false}>
        {ACCREDS.map((a) => <label key={a} className="flex items-center gap-2 py-1 text-[12px] text-slate-700 cursor-pointer"><input type="checkbox" checked={filters.accreds.includes(a)} onChange={() => toggleList('approval', filters.accreds, a)} className="w-3.5 h-3.5 accent-[#0b4bd6]" /> {a}</label>)}
      </Section>
      <button type="button" onClick={() => setDrawer(false)} className="mt-2 w-full py-2.5 rounded-md bg-[#0b3fbf] hover:bg-[#0a3498] text-white text-[13px] font-bold cursor-pointer">Apply Filters</button>
      <p className="text-center text-[11px] text-slate-500 mt-2">{data.loading ? 'Searching…' : `${data.total} colleges found`}</p>
    </div>
  );

  // ------------------------------------------------------------------ card
  // A render function (not a component): defining a component here would remount every card on each render.
  const renderCard = ({ c, m, fee }) => {
    // With a mode filter on, show the course offered in that mode.
    const offering = (filters.modes.length && (c.collegeCourses || []).find((o) => filters.modes.includes(o.mode) && (!filters.category || (o.course?.name || '').toLowerCase().includes(filters.category.toLowerCase())))) || pickOffering(c, filters.category);
    const stats = c.placementStats || {};
    const photo = safeHref(c.bannerUrl) || (c.galleryImages || []).map(safeHref).find(Boolean);
    const saved = wishlist.some((w) => w.id === c.id);
    const compared = compareList.some((x) => x.id === c.id);
    const approvals = approvalLabels(c).slice(0, 2);
    const firstYear = Number(offering?.feePerYear) || 0;
    const grid = view === 'grid';
    return (
      <article className={`bg-white rounded-xl border border-slate-200 p-3 hover:shadow-md transition-shadow ${grid ? 'flex flex-col' : 'grid sm:grid-cols-[180px_minmax(0,1fr)] lg:grid-cols-[180px_minmax(0,1fr)_190px] gap-4'}`}>
        <Link to={`/colleges/${c.slug}`} className={`relative block rounded-lg overflow-hidden bg-gradient-to-br from-[#0b2a6f] to-[#2563eb] ${grid ? 'h-36' : 'h-36 sm:h-full min-h-[130px]'}`}>
          {photo ? <img src={photo} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} className="absolute inset-0 w-full h-full object-cover" /> : <span className="absolute inset-0 flex items-center justify-center"><CollegeLogo college={c} size={56} /></span>}
          {m && <span className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-extrabold text-white ${m.score >= 90 ? 'bg-emerald-600' : m.score >= 80 ? 'bg-emerald-500' : 'bg-amber-500'}`}>{matchLabel(m.score).text.replace(' Match', '')} · {m.score}%</span>}
        </Link>

        <div className="min-w-0">
          <div className="flex items-start gap-2">
            <Link to={`/colleges/${c.slug}`} className="text-[16px] font-extrabold text-[#0b1f4f] hover:underline leading-tight">{c.name}</Link>
            {c.isVerified && <BadgeCheck className="w-4 h-4 text-[#0b4bd6] shrink-0 mt-0.5" aria-label="Verified" />}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-600">
            <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{[c.city, c.state].filter(Boolean).join(', ')}</span>
            {c.universityType && <span>{c.universityType}</span>}
            {c.establishedYear && <span>Established {c.establishedYear}</span>}
            {c.nirfRanking && <span className="px-2 py-0.5 rounded border border-blue-200 text-[#0b4bd6] font-bold">NIRF #{c.nirfRanking}</span>}
          </div>
          {offering && <p className="mt-2 text-[13px] font-bold text-slate-800">{offering.course?.name} {offering.course?.level ? `(${offering.course.level})` : ''}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-slate-500">
            {offering?.duration && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{offering.duration}</span>}
            {offering?.mode && <span className="flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" />{offering.mode}</span>}
            {approvals.map((a) => <span key={a} className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" />{a}</span>)}
          </div>
          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div><dt className="text-slate-500">Avg. Package</dt><dd className="text-[13px] font-extrabold text-[#0b1f4f]">{formatLPA(stats.average ?? c.averagePackage) || '—'}</dd></div>
            <div><dt className="text-slate-500">Highest Package</dt><dd className="text-[13px] font-extrabold text-[#0b1f4f]">{formatLPA(stats.highest ?? c.highestPackage) || '—'}</dd></div>
            <div><dt className="text-slate-500">Placement Rate</dt><dd className="text-[13px] font-extrabold text-emerald-600">{stats.rate != null ? `${stats.rate}%` : '—'}</dd></div>
            <div><dt className="text-slate-500">Rating</dt><dd className="text-[13px] font-extrabold text-[#0b1f4f]">★ {Number(c.rating || 0).toFixed(1)} <span className="font-normal text-slate-400">({(c.reviewCount || 0).toLocaleString('en-IN')})</span></dd></div>
          </dl>
        </div>

        <div className={`flex ${grid ? 'flex-row items-end justify-between mt-3 pt-3 border-t border-slate-100' : 'sm:col-span-2 lg:col-span-1 lg:flex-col lg:items-end lg:justify-between'} gap-3`}>
          <div className={grid ? '' : 'lg:text-right'}>
            <div className="text-[11px] text-slate-500">Total Fee</div>
            <div className="text-[18px] font-extrabold text-[#0b1f4f] leading-tight">{lakh(fee) || 'On request'}</div>
            {firstYear > 0 && <div className="text-[10.5px] text-slate-500">1st Year Fee: {lakh(firstYear)}</div>}
          </div>
          <div className="flex flex-col gap-2 items-stretch lg:items-end">
            <div className="flex gap-2">
              <Link to={`/colleges/${c.slug}`} className="px-5 py-2 rounded-md bg-[#0b3fbf] hover:bg-[#0a3498] text-white text-[12px] font-bold whitespace-nowrap">View Details</Link>
              <button type="button" onClick={() => toggleWishlist(c)} aria-label={saved ? 'Remove from shortlist' : 'Add to shortlist'} aria-pressed={saved} className={`w-9 h-9 rounded-md border flex items-center justify-center cursor-pointer ${saved ? 'bg-rose-50 border-rose-300 text-rose-500' : 'border-slate-300 text-rose-400 hover:border-rose-300'}`}><Heart className={`w-4 h-4 ${saved ? 'fill-rose-500' : ''}`} /></button>
            </div>
            <label className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={compared} onChange={() => (compared ? removeFromCompare(c.id) : addToCompare(c))} className="w-4 h-4 accent-[#0b4bd6]" /> Add to Compare
            </label>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />

      <div className="max-w-[1500px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 flex-1 pb-28 lg:pb-24">
        <nav className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-2"><Link to="/" className="hover:text-[#0b4bd6]">Home</Link><ChevronRight className="w-3 h-3" /><span className="text-slate-700">Search Colleges</span></nav>
        <h1 className="text-[26px] font-extrabold text-[#0b1f4f]">
          {filters.modes.length && filters.modes.every((m) => ['Online', 'Distance'].includes(m)) ? 'Online Universities'
            : filters.modes.length === 1 && filters.modes[0] === 'Full Time' ? 'Offline (On-Campus) Universities'
              : 'Search Colleges'}
        </h1>
        <p className="text-[13px] text-slate-600 mb-3">Find and compare the best colleges/universities that match your preferences.</p>

        <div className="relative mb-3 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search by college name, city or state..." aria-label="Search colleges" className="w-full pl-9 pr-3 py-2.5 rounded-md border border-slate-300 bg-white text-[13px] focus:outline-hidden focus:border-[#0b4bd6]" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_290px] gap-4 items-start">
          <aside className="hidden lg:block lg:sticky lg:top-[170px] max-h-[calc(100vh-190px)] overflow-y-auto">{FilterPanel}</aside>

          <main className="min-w-0 space-y-3">
            {chips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {chips.map(([k, label, remove], i) => (
                  <span key={`${k}-${i}`} className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-md border border-slate-300 bg-white text-[11.5px] font-semibold text-slate-700">{label}<button type="button" onClick={remove} aria-label={`Remove ${label}`} className="text-slate-400 hover:text-rose-500 cursor-pointer"><X className="w-3.5 h-3.5" /></button></span>
                ))}
                <button type="button" onClick={clearAll} className="px-3 py-1 rounded-md border border-slate-300 bg-white text-[11.5px] font-bold text-slate-700 hover:border-[#0b4bd6] cursor-pointer">Clear All</button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-[14px] font-extrabold text-[#0b1f4f]">{data.loading ? 'Searching…' : `${data.total} Colleges Found`}</h2>
                <button type="button" onClick={() => setDrawer(true)} className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-[12px] font-semibold text-slate-700 cursor-pointer"><SlidersHorizontal className="w-4 h-4" /> Filters{chips.length ? ` (${chips.length})` : ''}</button>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-slate-600">
                <label className="flex items-center gap-2">Sort by:
                  <select value={sort} onChange={(e) => setParams({ sort: e.target.value })} className="px-3 py-1.5 border border-slate-300 rounded-md bg-white text-[12px] font-semibold text-slate-800">
                    {quizDone && <option value="match">Best Match</option>}
                    <option value="rating">Highest Rating</option><option value="nirf">NIRF Ranking</option><option value="feeAsc">Fees: Low to High</option><option value="feeDesc">Fees: High to Low</option>
                  </select>
                </label>
                <div className="hidden sm:flex border border-slate-300 rounded-md overflow-hidden bg-white">
                  <button type="button" onClick={() => setParams({ view: '' })} aria-label="List view" aria-pressed={view === 'list'} className={`p-2 cursor-pointer ${view === 'list' ? 'bg-[#e6efff] text-[#0b4bd6]' : 'text-slate-500'}`}><LayoutList className="w-4 h-4" /></button>
                  <button type="button" onClick={() => setParams({ view: 'grid' })} aria-label="Grid view" aria-pressed={view === 'grid'} className={`p-2 cursor-pointer ${view === 'grid' ? 'bg-[#e6efff] text-[#0b4bd6]' : 'text-slate-500'}`}><LayoutGrid className="w-4 h-4" /></button>
                </div>
              </div>
            </div>

            {!quizDone && (
              <Link to="/quiz" className="flex items-center gap-3 rounded-lg bg-blue-50 border border-blue-100 px-4 py-2.5 text-[12.5px] text-[#0b1f4f] hover:bg-blue-100/60"><Sparkles className="w-4 h-4 text-[#0b4bd6]" /><span className="flex-1"><b>See your Best Match % on every college</b> — take the 1-minute quiz.</span><ChevronRight className="w-4 h-4" /></Link>
            )}

            {data.loading && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-44 rounded-xl bg-slate-100 animate-pulse" />)}</div>}
            {!data.loading && data.error && <div className="bg-white rounded-xl border border-rose-200 p-8 text-center text-sm text-rose-700">Could not load colleges. Please check your connection and try again.</div>}
            {!data.loading && !data.error && rows.length === 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center"><p className="text-sm font-semibold text-slate-700">No colleges match these filters.</p><button type="button" onClick={clearAll} className="mt-3 px-5 py-2 rounded-md bg-[#0b4bd6] text-white text-[12px] font-bold cursor-pointer">Clear filters</button></div>
            )}
            <div className={view === 'grid' ? 'grid sm:grid-cols-2 gap-3' : 'space-y-3'}>
              {!data.loading && rows.slice(0, shown).map(({ c, m, fee }) => <React.Fragment key={c.id}>{renderCard({ c, m, fee })}</React.Fragment>)}
            </div>
            {!data.loading && rows.length > shown && <button type="button" onClick={() => setShown((s) => s + PAGE)} className="w-full py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12.5px] font-bold hover:bg-blue-50 cursor-pointer">Show more colleges ({rows.length - shown} more)</button>}
            {!data.loading && data.total > rows.length && <p className="text-center text-[11px] text-slate-400">Showing the top {rows.length} of {data.total}. Narrow your filters to see the rest.</p>}
          </main>

          <aside className="hidden xl:block space-y-3">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-3"><h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Compare Colleges ({compareList.length})</h3><Link to="/compare" className="text-[11px] font-semibold text-[#0b4bd6] hover:underline">View Comparison →</Link></div>
              {compareList.length === 0 && <p className="text-[11.5px] text-slate-400 mb-2">Tick “Add to Compare” on up to 4 colleges.</p>}
              {compareList.map((c) => (
                <div key={c.id} className="flex items-center gap-2.5 py-2"><CollegeLogo college={c} size={34} className="border border-slate-200" /><div className="min-w-0 flex-1"><div className="text-[12px] font-bold text-slate-900 truncate">{c.name}</div><div className="text-[10.5px] text-slate-500 truncate">{[c.city, c.state].filter(Boolean).join(', ')}</div></div><button type="button" onClick={() => removeFromCompare(c.id)} aria-label={`Remove ${c.name}`} className="text-slate-400 hover:text-rose-500 cursor-pointer"><X className="w-3.5 h-3.5" /></button></div>
              ))}
              <button type="button" onClick={() => navigate('/compare')} disabled={compareList.length < 2} className="mt-2 w-full flex items-center justify-center gap-2 py-2 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"><GitCompare className="w-4 h-4" /> Compare Now</button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-3"><h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Shortlisted Colleges ({wishlist.length})</h3><Link to="/wishlist" className="text-[11px] font-semibold text-[#0b4bd6] hover:underline">View All →</Link></div>
              {wishlist.length === 0 && <p className="text-[11.5px] text-slate-400">Tap the heart on a college to save it.</p>}
              {wishlist.slice(0, 5).map((c) => (
                <div key={c.id} className="flex items-center gap-2.5 py-1.5"><CollegeLogo college={c} size={28} className="border border-slate-200" /><span className="flex-1 text-[12px] font-semibold text-slate-800 truncate">{c.name}</span><button type="button" onClick={() => toggleWishlist(c)} aria-label={`Remove ${c.name} from shortlist`} className="text-rose-500 cursor-pointer"><Heart className="w-3.5 h-3.5 fill-rose-500" /></button></div>
              ))}
              <Link to="/wishlist" className="mt-2 flex items-center justify-center gap-2 py-2 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50">View Shortlist</Link>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-[13px] font-extrabold text-[#0b1f4f] mb-2">Quick Actions</h3>
              {[[Wallet, 'Check Fees & Scholarships', 'Compare fees, scholarships & ROI', '/scholarships'], [Trophy, 'Check Placements', 'Average package, top recruiters', '/compare'], [Target, 'Predict Your Admission', 'Check your chances of getting in', '/predictor'], [Headset, 'Talk to Our Counsellor', 'Get expert guidance for free', null]].map(([Icon, t, d, to]) => {
                const body = (<><span className="w-8 h-8 rounded-lg bg-blue-50 text-[#0b4bd6] flex items-center justify-center shrink-0"><Icon className="w-4 h-4" /></span><span className="flex-1 leading-tight"><span className="block text-[12px] font-bold text-slate-800">{t}</span><span className="block text-[10.5px] text-slate-500">{d}</span></span><ChevronRight className="w-4 h-4 text-slate-400" /></>);
                return to ? <Link key={t} to={to} className="flex items-center gap-3 py-2 border-t border-slate-100 first:border-0">{body}</Link> : <button key={t} type="button" onClick={() => setCounsellingModalOpen(true)} className="w-full flex items-center gap-3 py-2 border-t border-slate-100 text-left cursor-pointer">{body}</button>;
              })}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Not sure which college is best for you?</h3>
              <p className="text-[11.5px] text-slate-500 mt-1">Take our Best Match quiz and get personalised recommendations.</p>
              <Link to="/quiz" className="mt-3 inline-block px-5 py-2 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50">Start Quiz Now</Link>
            </div>
          </aside>
        </div>
      </div>

      {/* mobile filter drawer */}
      {drawer && (
        <div className="fixed inset-0 z-[65] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setDrawer(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl bg-[#f5f7fb] p-3">
            <div className="flex items-center justify-between px-1 pb-2"><span className="text-[15px] font-extrabold text-[#0b1f4f]">Filters</span><button type="button" onClick={() => setDrawer(false)} aria-label="Close filters" className="p-1.5 text-slate-500 cursor-pointer"><X className="w-5 h-5" /></button></div>
            {FilterPanel}
          </div>
        </div>
      )}

      {/* sticky action bar: compare / shortlist / apply / enquire */}
      <div className="fixed bottom-[60px] lg:bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(1180px,calc(100%-16px))] bg-white rounded-xl border border-slate-200 shadow-[0_8px_32px_rgba(15,23,42,0.22)] px-3 sm:px-5 py-2.5 flex items-center gap-2 sm:gap-5 print:hidden">
        <span className="hidden sm:block text-[12.5px] font-extrabold text-[#0b1f4f] whitespace-nowrap">{data.loading ? 'Searching…' : `${data.total} Colleges Found`}</span>
        <button type="button" onClick={() => navigate('/compare')} className="flex items-center gap-1.5 text-[12px] font-bold text-[#0b3fbf] cursor-pointer"><GitCompare className="w-4 h-4" /> Compare <span className="text-slate-500">({compareList.length})</span></button>
        <Link to="/wishlist" className="flex items-center gap-1.5 text-[12px] font-bold text-[#0b3fbf]"><Heart className="w-4 h-4" /> Shortlist <span className="text-slate-500">({wishlist.length})</span></Link>
        <span className="flex-1" />
        <button type="button" onClick={applyNow} className="px-3 sm:px-7 py-2 rounded-md bg-[#0b3fbf] hover:bg-[#0a3498] text-white text-[12px] sm:text-[12.5px] font-bold whitespace-nowrap cursor-pointer">Apply Now</button>
        <button type="button" onClick={() => setEnquiry(true)} className="px-3 sm:px-6 py-2 rounded-md border border-[#0b3fbf] text-[#0b3fbf] hover:bg-blue-50 text-[12px] sm:text-[12.5px] font-bold whitespace-nowrap cursor-pointer">Enquire<span className="hidden sm:inline"> Now</span></button>
      </div>

      <Footer />
      <CounsellingModal />
      <AuthModal />
      <CityModal />
      <EnquiryModal open={enquiry} onClose={() => setEnquiry(false)} college={applyTarget && { id: applyTarget.id, name: applyTarget.name }} onApply={applyTarget ? () => navigate(`/colleges/${applyTarget.slug}/apply`) : undefined} />
    </div>
  );
}
