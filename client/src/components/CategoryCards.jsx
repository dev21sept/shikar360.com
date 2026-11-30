import React from 'react';
import { Monitor, Stethoscope, Globe, GraduationCap } from 'lucide-react';
import { CATEGORY_CARDS } from '../data/mockData';

const ICONS = { Monitor, Stethoscope, Globe, GraduationCap };

// Pastel card styling per theme (matches the home page design).
const THEMES = {
  blue: { card: 'bg-[#eef4ff] border-[#dbe7ff]', badge: 'bg-[#1d5fd8]', btn: 'bg-[#1d5fd8] hover:bg-[#1750b8]' },
  green: { card: 'bg-[#eefaf3] border-[#d3f0df]', badge: 'bg-[#17a24a]', btn: 'bg-[#17a24a] hover:bg-[#12883e]' },
  purple: { card: 'bg-[#f4efff] border-[#e5dbff]', badge: 'bg-[#7c3aed]', btn: 'bg-[#7c3aed] hover:bg-[#6a2fd0]' },
  orange: { card: 'bg-[#fff3ea] border-[#ffe1cc]', badge: 'bg-[#f97316]', btn: 'bg-[#f97316] hover:bg-[#ea580c]' },
};

export default function CategoryCards({ onSelectCategory }) {
  return (
    <section className="pt-6 pb-4 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CATEGORY_CARDS.map((card) => {
            const t = THEMES[card.theme] || THEMES.blue;
            const Icon = ICONS[card.icon] || GraduationCap;
            return (
              <div key={card.id} className={`rounded-xl border px-5 pt-6 pb-5 flex flex-col items-center text-center hover:shadow-lg hover:-translate-y-0.5 transition-all ${t.card}`}>
                <span className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-md ${t.badge}`}>
                  <Icon className="w-7 h-7" />
                </span>
                <h3 className="mt-4 text-[17px] font-extrabold text-slate-900 leading-snug">{card.title}</h3>
                <p className="mt-2 text-[13px] text-slate-600 leading-relaxed flex-1">{card.description}</p>
                <button
                  type="button"
                  onClick={() => onSelectCategory?.(card)}
                  className={`mt-5 px-7 py-2 rounded-md text-[13px] font-bold text-white cursor-pointer transition-colors ${t.btn}`}
                >
                  Explore Now
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
