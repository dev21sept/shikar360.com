import React from 'react';
import { Database, Scale, ShieldCheck, Heart, UserCheck, Send } from 'lucide-react';
import { WHY_CHOOSE_ITEMS } from '../data/mockData';
import { BRAND } from '../config/brand';

const ICONS = {
  Database: { Icon: Database, tone: 'text-[#0b4bd6] bg-blue-50' },
  Scale: { Icon: Scale, tone: 'text-emerald-600 bg-emerald-50' },
  ShieldCheck: { Icon: ShieldCheck, tone: 'text-rose-500 bg-rose-50' },
  Bookmark: { Icon: Heart, tone: 'text-amber-500 bg-amber-50' },
  UserCheck: { Icon: UserCheck, tone: 'text-violet-600 bg-violet-50' },
  MessageSquare: { Icon: Send, tone: 'text-sky-600 bg-sky-50' },
};

export default function WhyChooseUs() {
  return (
    <section className="py-5 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.05)] px-5 py-5">
          <h2 className="text-center text-xl font-extrabold text-slate-900">Why Choose {BRAND.name}?</h2>
          <div className="mt-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-5">
            {WHY_CHOOSE_ITEMS.map((item) => {
              const { Icon, tone } = ICONS[item.icon] || ICONS.Database;
              return (
                <div key={item.title} className="flex items-start gap-2.5">
                  <span className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${tone}`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="leading-snug">
                    <h4 className="text-[13px] font-bold text-slate-900">{item.title}</h4>
                    <p className="text-[11.5px] text-slate-500 mt-0.5">{item.subtitle}</p>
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
