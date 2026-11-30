import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { getColleges } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatFeeShort, initials, logoColour, safeHref } from '../utils/college';

export function CollegeLogo({ college, size = 44, className = '' }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size };
  if (college.logoUrl && !broken) {
    return (
      <img
        src={college.logoUrl}
        alt=""
        style={style}
        onError={() => setBroken(true)}
        className={`rounded-full bg-white object-contain p-0.5 shrink-0 ${className}`}
      />
    );
  }
  return (
    <div
      style={{ ...style, color: logoColour(college.name), fontSize: size * 0.34 }}
      className={`rounded-full bg-white flex items-center justify-center font-black uppercase shrink-0 ${className}`}
    >
      {initials(college.shortName || college.name)}
    </div>
  );
}

function CollegeCard({ college, onRequestBrochure }) {
  const { addToCompare } = useAuth();
  const fee = formatFeeShort(college.topCourseFee);
  const brochure = safeHref(college.brochureUrl);
  const location = [college.city, college.state].filter(Boolean).join(', ');

  return (
    <article className="w-[300px] sm:w-[340px] shrink-0 snap-start bg-white rounded-md border border-slate-200 shadow-[0_1px_3px_rgba(0,0,0,0.06)] hover:shadow-lg transition-shadow overflow-hidden flex flex-col">
      {/* Banner */}
      <Link to={`/colleges/${college.slug}`} className="relative block h-[145px] bg-slate-700 group">
        {college.bannerUrl && (
          <img src={college.bannerUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />

        {college.score != null && (
          <span className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-black/70 text-white text-xs font-bold rounded-full pl-0.5 pr-2.5 py-0.5">
            <span className="w-6 h-6 rounded-full bg-[#1a56db] flex items-center justify-center text-[9px] font-black">S360</span>
            {Number(college.score).toString()}/10
          </span>
        )}

        <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3">
          <CollegeLogo college={college} size={42} />
          <div className="min-w-0 text-white">
            <h3 className="text-[15px] font-bold leading-tight line-clamp-2 group-hover:underline">{college.name}</h3>
            <p className="text-xs text-white/85 mt-0.5 truncate">
              {location}{college.approvalsText ? ` | ${college.approvalsText}` : ''}
            </p>
          </div>
        </div>
      </Link>

      {/* Body */}
      <div className="px-3 pt-2.5 pb-1 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3 min-h-[64px]">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-slate-800 leading-snug line-clamp-2">
              {college.topCourseName || college.shortName || 'Courses available'}
            </p>
            {fee && (
              <p className="text-sm mt-1.5">
                <span className="font-bold text-[#1a9bd7]">{fee}</span>{' '}
                <span className="text-slate-500">Total Fees</span>
              </p>
            )}
          </div>
          <div className="text-right shrink-0">
            <div className="flex items-center justify-end gap-1 text-[15px] font-bold text-slate-800">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              {Number(college.rating || 0).toFixed(1)}/5
            </div>
            <div className="text-sm text-slate-500">{(college.reviewCount || 0).toLocaleString('en-IN')} reviews</div>
          </div>
        </div>

        <p className="text-[13px] text-slate-500 truncate border-t border-slate-200 mt-3 pt-2.5 pb-2.5">
          {college.rankingText || (college.nirfRanking ? `Ranked #${college.nirfRanking} NIRF` : `Estd. ${college.establishedYear || '—'}`)}
        </p>

        <div className="border-t border-slate-200 divide-y divide-slate-200 text-[13px] font-semibold text-slate-800">
          <Link to={`/colleges/${college.slug}/courses`} className="flex items-center justify-between py-2.5 hover:text-[#1a56db]">
            View All Courses and fees <ChevronRight className="w-4 h-4 text-slate-500" />
          </Link>
          {brochure ? (
            <a href={brochure} target="_blank" rel="noreferrer" className="flex items-center justify-between py-2.5 hover:text-[#1a56db]">
              Download Brochure <ChevronRight className="w-4 h-4 text-slate-500" />
            </a>
          ) : (
            <button type="button" onClick={() => onRequestBrochure?.(college)} className="w-full flex items-center justify-between py-2.5 hover:text-[#1a56db] cursor-pointer">
              Download Brochure <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
          )}
          <button type="button" onClick={() => addToCompare(college)} className="w-full flex items-center justify-between py-2.5 hover:text-[#1a56db] cursor-pointer">
            Compare <ChevronRight className="w-4 h-4 text-slate-500" />
          </button>
        </div>
      </div>
    </article>
  );
}

function CardRow({ colleges, onRequestBrochure }) {
  const ref = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [colleges]);

  const scroll = (dir) => ref.current?.scrollBy({ left: dir * 360, behavior: 'smooth' });

  const Arrow = ({ dir }) => (
    <button
      type="button"
      onClick={() => scroll(dir)}
      aria-label={dir > 0 ? 'Next colleges' : 'Previous colleges'}
      className={`absolute top-1/2 -translate-y-1/2 ${dir > 0 ? '-right-3 sm:-right-5' : '-left-3 sm:-left-5'} z-10 w-12 h-12 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.18)] flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer`}
    >
      {dir > 0 ? <ChevronRight className="w-6 h-6" /> : <ChevronLeft className="w-6 h-6" />}
    </button>
  );

  return (
    <div className="relative">
      {canLeft && <Arrow dir={-1} />}
      <div ref={ref} onScroll={update} className="flex gap-4 overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-1">
        {colleges.map((c) => (
          <CollegeCard key={c.id} college={c} onRequestBrochure={onRequestBrochure} />
        ))}
      </div>
      {canRight && <Arrow dir={1} />}
    </div>
  );
}

export default function TopColleges({ onRequestBrochure, limit = 16 }) {
  const [colleges, setColleges] = useState(null);

  useEffect(() => {
    let alive = true;
    getColleges({ isFeatured: 'true', sortBy: 'displayOrder', limit }).then((res) => {
      if (alive) setColleges(res?.colleges || []);
    });
    return () => { alive = false; };
  }, [limit]);

  if (colleges && colleges.length === 0) return null;

  // Two rows like a magazine grid: first half on top, second half below.
  const half = colleges ? Math.ceil(colleges.length / 2) : 0;
  const rows = colleges ? [colleges.slice(0, half), colleges.slice(half)].filter((r) => r.length) : [];

  return (
    <section id="top-colleges" className="py-12 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Top Universities/Colleges</h2>
          <Link to="/colleges" className="text-sm font-bold text-[#1a56db] hover:underline whitespace-nowrap">View all →</Link>
        </div>

        {!colleges ? (
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="w-[300px] sm:w-[340px] h-[390px] shrink-0 rounded-md bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-5">
            {rows.map((row, i) => (
              <CardRow key={i} colleges={row} onRequestBrochure={onRequestBrochure} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
