import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Star, Trophy, Target, Clock, RefreshCw, MapPin, BadgeCheck, ChevronRight } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import CounsellingModal from '../components/CounsellingModal';
import AuthModal from '../components/AuthModal';
import EnquiryModal from '../components/EnquiryModal';
import MatchRing, { MatchChip } from '../components/MatchRing';
import { RecommendationActionBar } from '../components/StickyActionBar';
import { CollegeLogo } from '../components/TopColleges';
import { useAuth } from '../context/AuthContext';
import { getColleges } from '../services/api';
import { rankColleges, offersCourse, hasPreferences, emiFor, PRIORITIES, feeFor } from '../utils/matchScore';
import { formatINR, formatLPA, approvalLabels, numberFrom, safeHref } from '../utils/college';

const TABS = [
  { id: 'all', label: 'All Recommendations', test: () => true },
  { id: 'best', label: 'Best Match (90%+)', test: (s) => s >= 90 },
  { id: 'vgood', label: 'Very Good (80% - 89%)', test: (s) => s >= 80 && s < 90 },
  { id: 'good', label: 'Good (70% - 79%)', test: (s) => s >= 70 && s < 80 },
];

const SORTS = {
  match: { label: 'Best Match', fn: (a, b) => b.match.score - a.match.score },
  fees: { label: 'Lowest Fees', fn: (a, b) => (a.match.fee || Infinity) - (b.match.fee || Infinity) },
  rating: { label: 'Highest Rating', fn: (a, b) => (b.college.rating || 0) - (a.college.rating || 0) },
  package: { label: 'Highest Package', fn: (a, b) => numberFrom(b.college.placementStats?.highest ?? b.college.highestPackage) - numberFrom(a.college.placementStats?.highest ?? a.college.highestPackage) },
};

const RANK_STYLE = ['bg-amber-400 text-white', 'bg-slate-300 text-slate-700', 'bg-orange-300 text-white'];

function Stat({ label, value, sub }) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] font-extrabold text-[#0b1f4f] leading-tight break-words">{value}</div>
      <div className="text-[10.5px] text-slate-500">{label}</div>
      {sub}
    </div>
  );
}

export default function RecommendationsPage() {
  const navigate = useNavigate();
  const { preferences, setPreferences, wishlist, compareList, addToCompare, toggleWishlist } = useAuth();
  const [pool, setPool] = useState(null);
  const [tab, setTab] = useState('all');
  const [sort, setSort] = useState('match');
  const [selectedId, setSelectedId] = useState(null);
  const [enquiry, setEnquiry] = useState({ open: false, college: null });

  useEffect(() => {
    let alive = true;
    getColleges({ limit: 100, sortBy: 'rating' }).then((res) => { if (alive) setPool(res?.colleges || []); });
    return () => { alive = false; };
  }, []);

  const quizDone = hasPreferences(preferences);

  const { ranked, courseFiltered } = useMemo(() => {
    if (!pool || !quizDone) return { ranked: [], courseFiltered: false };
    const matching = pool.filter((c) => offersCourse(c, preferences.course));
    const useMatching = matching.length >= 3 || !preferences.course;
    return { ranked: rankColleges(useMatching ? matching : pool, preferences), courseFiltered: useMatching && !!preferences.course };
  }, [pool, preferences, quizDone]);

  const visible = useMemo(() => {
    const test = TABS.find((t) => t.id === tab).test;
    return ranked.filter((r) => test(r.match.score)).sort(SORTS[sort].fn);
  }, [ranked, tab, sort]);

  const selected = ranked.find((r) => r.college.id === selectedId) || ranked[0];
  const top = ranked[0];
  const topFour = ranked.slice(0, 4);

  // How much cheaper the cheapest compared college is vs. the priciest one.
  const saving = useMemo(() => {
    const fees = compareList.map((c) => feeFor(c, preferences?.course)).filter(Boolean);
    return fees.length > 1 ? Math.max(...fees) - Math.min(...fees) : 0;
  }, [compareList, preferences]);

  const retake = () => { setPreferences(null); navigate('/quiz'); };

  // ------------------------------------------------------------- no quiz yet
  if (!quizDone) {
    return (
      <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
        <Header />
        <WhatsAppTab />
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
            <span className="w-14 h-14 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center mx-auto"><Target className="w-7 h-7" /></span>
            <h1 className="mt-4 text-xl font-extrabold text-[#0b1f4f]">Get your personalized recommendations</h1>
            <p className="mt-2 text-sm text-slate-600">Take the 1-minute preference quiz and we'll calculate a Best Match Score for every college.</p>
            <Link to="/quiz" className="mt-5 inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0b2a6f] hover:bg-[#0a2259] text-white text-sm font-bold">Start the quiz <ChevronRight className="w-4 h-4" /></Link>
          </div>
        </div>
        <Footer />
        <CounsellingModal />
        <AuthModal />
      </div>
    );
  }

  const prefRows = [
    ['Preferred Course', preferences.course || 'Any'],
    ['Preferred Budget', `${formatINR(preferences.budgetMin)} – ${formatINR(preferences.budgetMax)}${preferences.budgetMax >= 2000000 ? '+' : ''}`],
    ['Course Duration', preferences.duration === 'Any' ? 'Any' : `${preferences.duration} Year${preferences.duration > 1 ? 's' : ''}`],
    ['Learning Mode', preferences.mode],
    ['Top Priorities', (preferences.priorities || []).map((id) => PRIORITIES.find((p) => p.id === id)?.label).filter(Boolean).join(', ') || 'Balanced'],
    ['Preferred Location', preferences.location],
    ['Career Goal', preferences.goal || '—'],
  ];

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />

      <div className="max-w-[1500px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 flex-1">
        <div className="grid grid-cols-1 xl:grid-cols-[270px_minmax(0,1fr)_290px] gap-4 items-start">

          {/* ---------------- Left: quiz status ---------------- */}
          <aside className="space-y-3">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Your Preference Quiz</h3>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10.5px] font-bold border border-emerald-200">Completed ✓</span>
              </div>
              <div className="mt-4 flex items-center gap-4">
                {top && <MatchRing score={top.match.score} size={84} stroke={8} />}
                <div className="leading-tight">
                  <div className="text-[12px] text-slate-500">Your Best Match Score</div>
                  {top && <MatchChip score={top.match.score} className="mt-1" />}
                </div>
              </div>
              <Link to="/quiz" className="mt-4 block text-center py-2 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50">View / Edit Preferences</Link>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Your Preferences Summary</h3>
              <ul className="mt-3 space-y-3">
                {prefRows.map(([k, v]) => (
                  <li key={k} className="flex gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5"><Check className="w-3 h-3" strokeWidth={3} /></span>
                    <div className="leading-tight min-w-0"><div className="text-[11px] text-slate-500">{k}</div><div className="text-[12px] font-bold text-slate-900">{v}</div></div>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={retake} className="mt-4 w-full flex items-center justify-center gap-2 py-2 rounded-md border border-slate-300 text-[12px] font-bold text-[#0b4bd6] hover:border-[#0b4bd6] cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Retake Quiz</button>
            </div>
          </aside>

          {/* ---------------- Center: ranked list ---------------- */}
          <main className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-[22px] font-extrabold text-[#0b1f4f]">Your Personalized College Recommendations 🎉</h1>
                <p className="text-[12.5px] text-slate-600 mt-0.5">Based on your preferences and our scoring (placements, fees, learning experience, reputation, accreditation).</p>
              </div>
              <div className="flex gap-2">
                <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 px-3 py-2"><Trophy className="w-5 h-5 text-emerald-600" /><div className="leading-tight"><div className="text-[10px] text-slate-500">Colleges Scored</div><div className="text-[13px] font-extrabold">{ranked.length}</div></div></div>
                <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 px-3 py-2"><Target className="w-5 h-5 text-rose-500" /><div className="leading-tight"><div className="text-[10px] text-slate-500">Best Match Score</div><div className="text-[13px] font-extrabold">{top ? `${top.match.score}%` : '—'}</div></div></div>
                <div className="hidden sm:flex items-center gap-2 bg-white rounded-lg border border-slate-200 px-3 py-2"><Clock className="w-5 h-5 text-slate-500" /><div className="leading-tight"><div className="text-[10px] text-slate-500">Last Updated</div><div className="text-[13px] font-extrabold">{new Date(preferences.completedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</div></div></div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {TABS.map((t) => {
                  const count = ranked.filter((r) => t.test(r.match.score)).length;
                  return (
                    <button key={t.id} type="button" onClick={() => setTab(t.id)}
                      className={`px-3.5 py-1.5 rounded-md border text-[12px] font-semibold cursor-pointer ${tab === t.id ? 'bg-[#e6efff] text-[#0b4bd6] border-[#c9dbff]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#0b4bd6]'}`}>
                      {t.label} ({count})
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 text-[12px] text-slate-600">Sort by:
                <select value={sort} onChange={(e) => setSort(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-md bg-white text-[12px] font-semibold text-slate-800">
                  {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                </select>
              </label>
            </div>

            {!courseFiltered && preferences.course && (
              <p className="text-[12px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Only a few colleges list {preferences.course}, so we scored all colleges. Fees shown are for each college's closest course.</p>
            )}

            {!pool && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-44 rounded-xl bg-slate-100 animate-pulse" />)}</div>}
            {pool && visible.length === 0 && <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">No colleges in this match range. Try another tab.</div>}

            {visible.map(({ college, match }) => {
              const rank = ranked.findIndex((r) => r.college.id === college.id);
              const photo = safeHref(college.bannerUrl) || (college.galleryImages || []).map(safeHref).find(Boolean);
              const labels = approvalLabels(college).slice(0, 3);
              const inCompare = compareList.some((c) => c.id === college.id);
              const shortlisted = wishlist.some((c) => c.id === college.id);
              const stats = college.placementStats || {};
              const isSel = selected?.college.id === college.id;
              return (
                <article key={college.id} onClick={() => setSelectedId(college.id)}
                  className={`bg-white rounded-xl border p-4 cursor-pointer transition-shadow ${isSel ? 'border-[#0b4bd6] shadow-md' : 'border-slate-200 hover:shadow-md'}`}>
                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_100px_270px] gap-4">
                    <div className="min-w-0">
                      <div className="flex gap-3">
                        <div className="relative shrink-0">
                          <span className={`absolute -top-2 -left-2 z-10 w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-extrabold shadow ${RANK_STYLE[rank] || 'bg-slate-100 text-slate-600 border border-slate-200'}`}>{rank + 1}</span>
                          <div className="w-[130px] h-[92px] rounded-lg overflow-hidden bg-gradient-to-br from-[#0b2a6f] to-[#2563eb] flex items-center justify-center">
                            {photo ? <img src={photo} alt="" loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <CollegeLogo college={college} size={48} />}
                          </div>
                        </div>
                        <div className="min-w-0">
                          {rank === 0 && <span className="inline-block mb-1 px-2 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-extrabold">BEST MATCH</span>}
                          <Link to={`/colleges/${college.slug}`} onClick={(e) => e.stopPropagation()} className="block text-[16px] font-extrabold text-[#0b1f4f] hover:underline leading-tight">{college.name}</Link>
                          <p className="mt-1 flex items-center gap-1 text-[12px] text-slate-600"><MapPin className="w-3.5 h-3.5" />{[college.city, college.state].filter(Boolean).join(', ')}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">{labels.map((l) => <span key={l} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10.5px] font-semibold"><BadgeCheck className="w-3 h-3" />{l}</span>)}</div>
                          <p className="mt-1.5 flex items-center gap-1 text-[12px]"><Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /><b>{Number(college.rating || 0).toFixed(1)}</b><span className="text-slate-500">({(college.reviewCount || 0).toLocaleString('en-IN')} Reviews)</span></p>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-3 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
                        <Stat label="Total Program Fee" value={match.fee ? formatINR(match.fee) : '—'} />
                        <Stat label="EMI Options" value={match.fee ? `${formatINR(emiFor(match.fee))}/mo*` : '—'} />
                        <Stat label="Duration" value={match.offering?.duration || '—'} />
                        <Stat label="Highest Package" value={formatLPA(stats.highest ?? college.highestPackage) || '—'} />
                        <Stat label="Placement Rate" value={stats.rate != null ? `${stats.rate}%` : '—'} />
                      </div>
                    </div>

                    <div className="flex lg:flex-col items-center justify-center gap-2">
                      <MatchRing score={match.score} size={92} stroke={8} />
                    </div>

                    <div className="flex flex-col">
                      <div className={`rounded-lg p-3 flex-1 ${match.score >= 85 ? 'bg-emerald-50/70' : 'bg-orange-50/70'}`}>
                        <div>
                          <h4 className="text-[12px] font-extrabold text-[#0b1f4f]">{match.score >= 85 ? 'Why this college is a great match?' : 'Why this college is a good match?'}</h4>
                          <MatchChip score={match.score} className="mt-1" />
                        </div>
                        <ul className="mt-2 space-y-1">
                          {match.reasons.slice(0, 5).map((r) => <li key={r} className="flex items-start gap-1.5 text-[11.5px] text-slate-700"><Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-px" strokeWidth={3} />{r}</li>)}
                        </ul>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
                        <Link to={`/colleges/${college.slug}`} className="text-center py-2 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50">View Details</Link>
                        <button type="button" onClick={() => setEnquiry({ open: true, college })} className="py-2 rounded-md bg-[#f97316] hover:bg-[#ea580c] text-white text-[12px] font-bold cursor-pointer">Enquire Now</button>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px]" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => addToCompare(college)} className={`font-semibold cursor-pointer ${inCompare ? 'text-emerald-600' : 'text-[#0b4bd6] hover:underline'}`}>{inCompare ? '✓ In comparison' : '+ Add to compare'}</button>
                        <button type="button" onClick={() => toggleWishlist(college)} className={`font-semibold cursor-pointer ${shortlisted ? 'text-rose-600' : 'text-slate-600 hover:text-rose-600'}`}>{shortlisted ? '♥ Shortlisted' : '♡ Shortlist'}</button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
            <p className="text-[10.5px] text-slate-400">*EMI shown is total fee ÷ 24 months (approximate). Scores are a guide, not a guarantee — please verify details with the college.</p>
          </main>

          {/* ---------------- Right: breakdown & insights ---------------- */}
          <aside className="space-y-3">
            {selected && (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Match Score Breakdown</h3>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-3 truncate">{selected.college.name}</p>
                <div className="space-y-2.5">
                  {selected.match.breakdown.map((b, i) => (
                    <div key={b.key}>
                      <div className="flex items-center justify-between text-[11.5px] text-slate-700"><span>{b.label}</span><span className="font-bold">{b.pct}%</span></div>
                      <div className="h-2 rounded-full bg-slate-100 mt-1 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${b.pct}%`, background: ['#16a34a', '#2563eb', '#7c3aed', '#f59e0b', '#ec4899'][i % 5] }} /></div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[10.5px] text-slate-400">Weights adapt to the priorities you picked in the quiz.</p>
              </div>
            )}

            {topFour.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Placement &amp; Salary Insights</h3>
                <div className="flex items-center gap-3 text-[10.5px] text-slate-600 mt-1">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-[#0b3fbf] rounded-sm" />Highest (LPA)</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-emerald-500 rounded-sm" />Average (LPA)</span>
                </div>
                {(() => {
                  const rows = topFour.map(({ college }) => ({
                    name: college.shortName || college.name.split(/[\s-]/)[0],
                    high: numberFrom(college.placementStats?.highest ?? college.highestPackage),
                    avg: numberFrom(college.placementStats?.average ?? college.averagePackage),
                  }));
                  const max = Math.max(...rows.map((r) => r.high), 1);
                  return (
                    <div className="mt-3 flex items-end justify-around gap-2 h-[130px]">
                      {rows.map((r) => (
                        <div key={r.name} className="flex-1 flex flex-col items-center justify-end h-full">
                          <div className="flex items-end gap-1 h-[105px]">
                            <div className="w-4 rounded-t bg-[#0b3fbf]" style={{ height: `${(r.high / max) * 100}%` }} title={`Highest ${r.high} LPA`} />
                            <div className="w-4 rounded-t bg-emerald-500" style={{ height: `${(r.avg / max) * 100}%` }} title={`Average ${r.avg} LPA`} />
                          </div>
                          <span className="mt-1 text-[10px] font-semibold text-slate-600 truncate max-w-full">{r.name}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {selected && (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Student Reviews Snapshot</h3>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[26px] font-extrabold text-[#0b1f4f]">{Number(selected.college.rating || 0).toFixed(1)}<span className="text-sm text-slate-500">/5</span></span>
                  <div className="leading-tight"><span className="flex text-amber-400">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-3.5 h-3.5 ${n <= Math.round(selected.college.rating || 0) ? 'fill-amber-400' : 'text-slate-200'}`} />)}</span><span className="text-[10.5px] text-slate-500">({(selected.college.reviewCount || 0).toLocaleString('en-IN')} Reviews)</span></div>
                </div>
                <Link to={`/colleges/${selected.college.slug}/reviews`} className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[#0b4bd6] hover:underline">Read All Reviews <ChevronRight className="w-3.5 h-3.5" /></Link>
              </div>
            )}
          </aside>
        </div>
      </div>

      <RecommendationActionBar
        shortlistCount={wishlist.length}
        compareCount={compareList.length}
        saving={saving}
        onEnquire={() => setEnquiry({ open: true, college: top?.college || null })}
      />

      <Footer />
      <CounsellingModal />
      <AuthModal />
      <EnquiryModal
        open={enquiry.open}
        onClose={() => setEnquiry({ open: false, college: null })}
        college={enquiry.college}
        courseOptions={(enquiry.college?.collegeCourses || []).map((o) => o.course?.name).filter(Boolean)}
      />
    </div>
  );
}
