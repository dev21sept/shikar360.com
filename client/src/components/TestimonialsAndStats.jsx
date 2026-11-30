import React, { useState } from 'react';
import { Star, ChevronLeft, ChevronRight, Users, MessageSquare, Headset, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TESTIMONIALS, TRUST_STATS } from '../data/mockData';
import { BRAND } from '../config/brand';

const STAT_ICONS = [
  { Icon: Users, tone: 'text-[#0b4bd6] bg-blue-50' },
  { Icon: MessageSquare, tone: 'text-emerald-600 bg-emerald-50' },
  { Icon: Headset, tone: 'text-violet-600 bg-violet-50' },
  { Icon: Clock, tone: 'text-amber-500 bg-amber-50' },
];

export default function TestimonialsAndStats() {
  const [index, setIndex] = useState(0);
  const total = TESTIMONIALS.length;
  const current = TESTIMONIALS[index];
  const prev = () => setIndex((i) => (i === 0 ? total - 1 : i - 1));
  const next = () => setIndex((i) => (i === total - 1 ? 0 : i + 1));

  return (
    <section id="reviews" className="py-5 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

          {/* What Students Say */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.05)] p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-extrabold text-slate-900">What Students Say</h3>
              <Link to="/colleges" className="text-xs font-semibold text-[#0b4bd6] hover:underline">View All Reviews</Link>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={prev} aria-label="Previous review" className="w-7 h-7 shrink-0 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:text-[#0b4bd6] cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex-1 flex items-start gap-3 min-w-0">
                <img src={current.avatar} alt={current.name} className="w-14 h-14 rounded-full object-cover shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-[13px] font-bold text-slate-900">{current.name}</h4>
                      <p className="text-[11px] text-slate-500">{current.university}</p>
                    </div>
                    <div className="flex text-amber-400 shrink-0">
                      {[...Array(current.rating)].map((_, i) => <Star key={i} className="w-3.5 h-3.5 fill-current" />)}
                    </div>
                  </div>
                  <p className="mt-1.5 text-[12.5px] text-slate-700 leading-relaxed">{current.quote}</p>
                </div>
              </div>
              <button type="button" onClick={next} aria-label="Next review" className="w-7 h-7 shrink-0 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:text-[#0b4bd6] cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 flex justify-center gap-1.5">
              {TESTIMONIALS.map((_, i) => (
                <button key={i} type="button" onClick={() => setIndex(i)} aria-label={`Review ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${i === index ? 'w-4 bg-[#0b4bd6]' : 'w-1.5 bg-slate-300'}`} />
              ))}
            </div>
          </div>

          {/* Trusted by thousands */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.05)] p-5">
            <h3 className="text-[15px] font-extrabold text-slate-900 mb-4">Trusted By Thousands of Students &amp; Parents</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {TRUST_STATS.map((stat, i) => {
                const { Icon, tone } = STAT_ICONS[i];
                return (
                  <div key={stat.label} className="rounded-lg border border-slate-200 px-3 py-3 flex items-center gap-2.5">
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${tone}`}>
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <div className="leading-tight">
                      <div className="text-[14px] font-extrabold text-slate-900">{stat.value}</div>
                      <div className="text-[10.5px] text-slate-500">{stat.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="sr-only">{BRAND.name} has helped thousands of students.</p>
          </div>

        </div>
      </div>
    </section>
  );
}
