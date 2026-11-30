import React, { useState } from 'react';
import { Search, Building2, GraduationCap, BookOpen, Users } from 'lucide-react';
import { HERO_STATS, POPULAR_SEARCHES } from '../data/mockData';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1600&auto=format&fit=crop&q=80';

const STAT_ICONS = [
  { Icon: Building2, tone: 'text-[#0b4bd6] bg-blue-50' },
  { Icon: GraduationCap, tone: 'text-emerald-600 bg-emerald-50' },
  { Icon: BookOpen, tone: 'text-rose-500 bg-rose-50' },
  { Icon: Users, tone: 'text-amber-500 bg-amber-50' },
];

export default function HeroSection({ onSearchSubmit, onSelectPopularSearch }) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    onSearchSubmit?.(searchQuery.trim());
  };

  return (
    <section className="relative overflow-hidden bg-[#eef4ff]">
      {/* Right-hand photo, faded into the page colour */}
      <div className="absolute inset-y-0 right-0 w-full lg:w-[62%]">
        <img src={HERO_IMAGE} alt="" className="w-full h-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#eef4ff] via-[#eef4ff]/85 lg:via-[#eef4ff]/30 to-transparent" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="max-w-[560px]">
          <h1 className="text-[34px] sm:text-[40px] font-extrabold text-[#0b1f4f] tracking-tight leading-[1.15]">
            India's Education Discovery<br className="hidden sm:block" /> &amp; Admission Platform
          </h1>
          <p className="mt-3 text-[15px] text-slate-700 leading-relaxed max-w-md">
            Search, compare and choose the best colleges, universities and courses to build your future.
          </p>

          <form onSubmit={handleSearch} className="mt-6 flex items-stretch h-12 rounded-lg bg-white shadow-[0_4px_14px_rgba(11,42,111,0.12)] border border-slate-200 overflow-hidden focus-within:border-[#0b4bd6]">
            <div className="flex items-center pl-4 text-slate-400"><Search className="w-[18px] h-[18px]" /></div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search course, college, university or country..."
              className="flex-1 min-w-0 px-3 text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden bg-transparent"
            />
            <button type="submit" className="w-14 flex items-center justify-center bg-[#0b4bd6] hover:bg-[#0a3fb4] text-white cursor-pointer" title="Search">
              <Search className="w-5 h-5" />
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-bold text-slate-800">Popular Searches:</span>
            {POPULAR_SEARCHES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onSelectPopularSearch?.(item)}
                className="font-medium text-[#0b4bd6] hover:underline cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>

          {/* Stats card */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white rounded-xl border border-slate-200 shadow-[0_4px_14px_rgba(11,42,111,0.08)] px-4 py-3.5">
            {HERO_STATS.map((stat, i) => {
              const { Icon, tone } = STAT_ICONS[i];
              return (
                <div key={stat.label} className="flex items-center gap-2.5">
                  <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <div className="leading-tight">
                    <div className="text-[15px] font-extrabold text-slate-900">{stat.count}</div>
                    <div className="text-[11px] text-slate-500">{stat.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
