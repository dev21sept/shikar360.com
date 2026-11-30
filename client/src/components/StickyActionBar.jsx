import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X, BadgeCheck, Heart, GitCompare, Phone, MessageSquare, Headset, Sparkles, Zap, ArrowRight, Share2,
  PiggyBank, BarChart3, ShieldCheck, Clock, HandCoins,
} from 'lucide-react';
import { CollegeLogo } from './TopColleges';
import MatchRing from './MatchRing';
import { matchLabel } from '../utils/matchScore';

// ---------------------------------------------------------------------------
// 1) College page: floating card with Enquire/Apply + Compare + Shortlist + Counsellor
// ---------------------------------------------------------------------------
function ActionButton({ onClick, tone, icon: Icon, title, sub, active }) {
  const tones = {
    orange: 'bg-[#f97316] hover:bg-[#ea580c] text-white',
    navy: 'bg-[#0b3fbf] hover:bg-[#0a3498] text-white',
    dark: 'bg-[#0b1f4f] hover:bg-[#08163a] text-white',
    outline: 'bg-white border border-slate-300 hover:border-[#0b4bd6] text-[#0b1f4f]',
    outlineActive: 'bg-rose-50 border border-rose-300 text-rose-600',
  };
  return (
    <button type="button" onClick={onClick} className={`flex items-center justify-center gap-2 sm:gap-2.5 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-lg text-left cursor-pointer transition-colors sm:min-w-[150px] ${tones[active ? 'outlineActive' : tone]}`}>
      <Icon className="w-5 h-5 shrink-0" />
      <span className="leading-tight">
        <span className="block text-[12px] sm:text-[13px] font-bold">{title}</span>
        <span className="hidden sm:block text-[10.5px] opacity-80">{sub}</span>
      </span>
    </button>
  );
}

export function CollegeActionBar({ college, isCompared, isShortlisted, onEnquire, onCompare, onShortlist, onCounsellor, match, naac }) {
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('shikhar360_actionbar_hidden') === '1');
  if (hidden) {
    return (
      <button type="button" onClick={() => { sessionStorage.removeItem('shikhar360_actionbar_hidden'); setHidden(false); }}
        className="fixed bottom-[68px] lg:bottom-4 left-4 z-40 px-4 py-2.5 rounded-full bg-[#f97316] text-white text-xs font-bold shadow-xl cursor-pointer print:hidden">
        Enquire / Compare / Shortlist
      </button>
    );
  }
  return (
    <div className="fixed bottom-[64px] lg:bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(1180px,calc(100%-16px))] bg-white rounded-xl border border-slate-200 shadow-[0_8px_32px_rgba(15,23,42,0.25)] print:hidden">
      <button type="button" aria-label="Hide action bar" onClick={() => { sessionStorage.setItem('shikhar360_actionbar_hidden', '1'); setHidden(true); }}
        className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-white border border-slate-200 shadow flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
      <div className="flex flex-wrap items-center gap-3 px-4 pt-3 pb-2">
        <div className="hidden md:flex items-center gap-3 min-w-0 pr-2">
          <CollegeLogo college={college} size={44} className="border border-slate-200" />
          <div className="leading-tight min-w-0">
            <div className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0b1f4f]">
              <span className="truncate max-w-[200px]">{college.name}</span>
              <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            </div>
            <div className="text-[11.5px] text-slate-600">{Number(college.rating || 0).toFixed(1)}/5 <span className="text-amber-400">★</span> ({(college.reviewCount || 0).toLocaleString('en-IN')} Reviews)</div>
            {college.nirfRanking ? <div className="text-[10.5px] font-semibold text-slate-500">#{college.nirfRanking} NIRF</div> : naac ? <div className="text-[10.5px] font-semibold text-slate-500">{naac}</div> : null}
          </div>
          {match && <MatchRing score={match.score} size={48} stroke={5} showCaption={false} />}
        </div>
        <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-2">
          <ActionButton onClick={onEnquire} tone="orange" icon={HandCoins} title="Enquire / Apply Now" sub="Get admission & fee details" />
          <ActionButton onClick={onCompare} tone="navy" icon={GitCompare} title={isCompared ? 'In Comparison ✓' : 'Compare'} sub={isCompared ? 'View comparison' : 'Add to comparison'} />
          <ActionButton onClick={onShortlist} tone="outline" active={isShortlisted} icon={Heart} title={isShortlisted ? 'Shortlisted' : 'Add to Shortlist'} sub={isShortlisted ? 'Saved for later' : 'Save for later'} />
          <ActionButton onClick={onCounsellor} tone="dark" icon={Headset} title="Talk to Counsellor" sub="Free counselling" />
        </div>
      </div>
      <div className="hidden sm:flex items-center justify-around px-4 py-1.5 border-t border-slate-100 text-[11px] font-semibold text-slate-600">
        <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-[#0b4bd6]" /> 100% Free Counselling</span>
        <span className="flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5 text-[#0b4bd6]" /> Expert Guidance</span>
        <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-[#0b4bd6]" /> Best College Options</span>
        <span className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-[#0b4bd6]" /> Quick Response</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2) Compare page: dark bottom bar
// ---------------------------------------------------------------------------
export function CompareActionBar({ count, courseName, best, saving, onSave, onShare, onEnquire, saved }) {
  const label = best ? matchLabel(best.score) : null;
  return (
    <div className="sticky bottom-[56px] lg:bottom-0 z-40 bg-[#0b1f4f] text-white shadow-[0_-6px_20px_rgba(11,31,79,0.3)] print:hidden">
      <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        {best ? (
          <div className="flex items-center gap-3">
            <MatchRing score={best.score} size={52} stroke={5} showCaption={false} className="[&_span]:!text-white" />
            <div className="leading-tight">
              <div className="text-[10.5px] text-blue-200">Best Match</div>
              <div className="text-[13.5px] font-extrabold">{best.name}</div>
              <div className="text-[10.5px] text-emerald-300 font-semibold">{label.text} for you</div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center"><BarChart3 className="w-5 h-5" /></span>
            <div className="leading-tight">
              <div className="text-[13.5px] font-extrabold">Comparing {count} {count === 1 ? 'University' : 'Universities'}</div>
              <div className="text-[11px] text-blue-200">{courseName || 'All courses'}</div>
            </div>
          </div>
        )}
        <div className="hidden xl:flex items-center gap-5 text-[11px]">
          {saving > 0 && (
            <div className="flex items-center gap-2"><PiggyBank className="w-5 h-5 text-amber-300" /><div className="leading-tight"><div className="text-blue-200">You can save up to</div><div className="font-extrabold text-amber-300 text-[13px]">₹{saving.toLocaleString('en-IN')}</div></div></div>
          )}
          <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-amber-300" /><div className="leading-tight"><div className="font-bold">100% Free Comparison</div><div className="text-blue-200">No hidden charges</div></div></div>
          <div className="flex items-center gap-2"><Headset className="w-4 h-4 text-amber-300" /><div className="leading-tight"><div className="font-bold">Expert Guidance</div><div className="text-blue-200">From admission to placement</div></div></div>
          <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-amber-300" /><div className="leading-tight"><div className="font-bold">Save Time</div><div className="text-blue-200">Shortlist the best</div></div></div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={onSave} className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#0b1f4f] text-[13px] font-bold hover:bg-slate-100 cursor-pointer"><Heart className={`w-4 h-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} /> {saved ? 'Saved' : 'Save Comparison'}</button>
          <button type="button" onClick={onShare} className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-white/40 text-white text-[13px] font-bold hover:bg-white/10 cursor-pointer"><Share2 className="w-4 h-4" /> Share Comparison</button>
          <button type="button" onClick={onEnquire} className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white text-[13px] font-extrabold cursor-pointer">View Admission &amp; Enquiry Options <ArrowRight className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3) Recommendations page: shortlist + compare + savings + expert
// ---------------------------------------------------------------------------
export function RecommendationActionBar({ shortlistCount, compareCount, saving, onEnquire }) {
  return (
    <div className="sticky bottom-[64px] lg:bottom-3 z-40 mx-auto w-[min(1500px,calc(100%-24px))] mt-6 rounded-xl bg-[#0b1f4f] text-white shadow-[0_8px_32px_rgba(11,31,79,0.4)] print:hidden">
      <div className="px-4 py-3 flex flex-wrap items-center gap-3">
        <Link to="/wishlist" className="flex items-center gap-3 px-4 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 min-w-[190px]">
          <Heart className="w-5 h-5" />
          <span className="leading-tight"><span className="block text-[13px] font-bold">Shortlisted ({shortlistCount})</span><span className="block text-[10.5px] text-blue-200">View Shortlist →</span></span>
        </Link>
        <Link to="/compare" className="flex items-center gap-3 px-4 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 min-w-[210px]">
          <GitCompare className="w-5 h-5" />
          <span className="leading-tight"><span className="block text-[13px] font-bold">Compare Colleges ({compareCount})</span><span className="block text-[10.5px] text-blue-200">View Comparison →</span></span>
        </Link>
        <div className="hidden lg:flex items-center gap-3 px-4 py-2 rounded-lg bg-white/10 flex-1 min-w-[230px]">
          <PiggyBank className="w-9 h-9 text-pink-300 shrink-0" />
          <span className="leading-tight">
            {saving > 0 ? (<><span className="block text-[10.5px] text-blue-200">You can save up to</span><span className="block text-[17px] font-extrabold text-amber-300">₹{saving.toLocaleString('en-IN')}</span><span className="block text-[10.5px] text-blue-200">by comparing fees &amp; scholarships</span></>)
              : (<><span className="block text-[13px] font-bold">Compare fees &amp; scholarships</span><span className="block text-[10.5px] text-blue-200">Add colleges to see how much you can save</span></>)}
          </span>
        </div>
        <div className="hidden xl:flex items-center gap-2 text-[11px]"><Phone className="w-4 h-4 text-emerald-300" /><span className="leading-tight"><span className="block font-bold">Get Expert Guidance</span><span className="block text-emerald-300">● Online now</span></span></div>
        <button type="button" onClick={onEnquire} className="ml-auto flex items-center gap-3 px-6 py-2.5 rounded-lg bg-[#f97316] hover:bg-[#ea580c] cursor-pointer">
          <span className="leading-tight text-left"><span className="block text-[14px] font-extrabold">View Admission &amp; Enquiry Options</span><span className="block text-[10.5px] opacity-90">Application, Fees, Scholarships &amp; more</span></span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
