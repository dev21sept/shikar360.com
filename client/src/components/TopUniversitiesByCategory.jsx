import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Star, Building2, Wifi } from 'lucide-react';
import { CATEGORY_TABS, UNIVERSITIES_BY_CATEGORY } from '../data/mockData';
import { getColleges } from '../services/api';
import { CollegeLogo } from './TopColleges';
import { formatFeeShort } from '../utils/college';

// Category tab -> course-name fragment understood by GET /colleges?category=
const CATEGORY_QUERY = { Engineering: 'Tech', Management: 'MBA', Medical: 'MBBS', Law: 'LLB', Pharmacy: 'Pharm', Nursing: 'Nursing', Commerce: 'Com', Arts: 'Arts', Science: 'Sc' };
const ONLINE_TABS = [['All', ''], ['MBA', 'MBA'], ['BBA', 'BBA'], ['BCA', 'BCA'], ['MCA', 'MCA']];

// One horizontal slider of universities. `mode` is the study mode filter sent to the API.
function UniversitySlider({ id, title, subtitle, icon: Icon, accent, mode, tabs, viewAllTo, sampleFallback }) {
  const [active, setActive] = useState(tabs[0].label);
  const [colleges, setColleges] = useState(null);
  const rowRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setColleges(null);
    const category = tabs.find((t) => t.label === active)?.query;
    const params = { sortBy: 'rating', limit: 12, mode };
    if (category) params.category = category;
    getColleges(params).then((res) => {
      if (!alive) return;
      const live = res?.colleges || [];
      if (live.length > 0) {
        setColleges(live.map((c) => ({
          id: c.id, name: c.shortName || c.name, slug: c.slug, college: c,
          location: [c.city, c.state].filter(Boolean).join(', '),
          rating: Number(c.rating || 0), reviews: c.reviewCount || 0,
          fee: formatFeeShort(c.topCourseFee),
        })));
      } else if (sampleFallback) {
        const sample = UNIVERSITIES_BY_CATEGORY[active] || [];
        setColleges(sample.map((u) => ({ id: u.id, name: u.name, slug: null, college: { name: u.name }, location: u.location, rating: u.rating, reviews: u.reviews, fee: null })));
      } else {
        setColleges([]);
      }
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, mode]);

  const scroll = (dir) => rowRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });

  return (
    <section id={id} className="py-4 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.05)] p-5">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-5">
            <div className="flex items-center gap-3 lg:min-w-[300px]">
              <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${accent}`}><Icon className="w-5 h-5" /></span>
              <div className="leading-tight"><h2 className="text-[17px] font-extrabold text-slate-900">{title}</h2><p className="text-[11.5px] text-slate-500">{subtitle}</p></div>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar flex-1">
              {tabs.map((t) => (
                <button key={t.label} type="button" onClick={() => setActive(t.label)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${active === t.label ? 'bg-[#e6efff] text-[#0b4bd6] border-[#c9dbff]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#0b4bd6]'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <Link to={viewAllTo} className="text-xs font-semibold text-[#0b4bd6] hover:underline whitespace-nowrap">View All →</Link>
          </div>

          <div className="relative mt-4">
            {colleges && colleges.length === 0 && <p className="py-8 text-center text-sm text-slate-400">No universities to show for this selection yet.</p>}
            <div ref={rowRef} className="flex gap-3 overflow-x-auto hide-scrollbar scroll-smooth pr-10">
              {!colleges
                ? [0, 1, 2, 3, 4].map((i) => <div key={i} className="w-[230px] h-[160px] shrink-0 rounded-lg bg-slate-100 animate-pulse" />)
                : colleges.map((u) => (
                  <div key={`${id}-${active}-${u.id}`} className="w-[230px] shrink-0 rounded-lg border border-slate-200 p-3.5 hover:shadow-md transition-shadow flex flex-col">
                    <div className="flex items-start gap-2.5">
                      <CollegeLogo college={u.college} size={40} className="border border-slate-100" />
                      <div className="min-w-0">
                        <h4 className="text-[13px] font-bold text-slate-900 leading-tight line-clamp-2">{u.name}</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">{u.location}</p>
                      </div>
                    </div>
                    <p className="mt-2 flex items-center gap-1 text-[11.5px] text-slate-700"><Star className="w-3 h-3 fill-amber-400 text-amber-400" /><span className="font-semibold">{u.rating.toFixed(1)}/5</span><span className="text-slate-400">({u.reviews.toLocaleString('en-IN')})</span></p>
                    <p className="mt-0.5 text-[11.5px] text-slate-500">{mode === 'Full Time' ? 'On Campus' : 'Online'}{u.fee ? ` · from ₹${u.fee}` : ''}</p>
                    <Link to={u.slug ? `/colleges/${u.slug}` : `/colleges?search=${encodeURIComponent(u.name)}`} className="inline-block mt-auto pt-2 text-[11.5px] font-semibold text-[#0b4bd6] hover:underline">View Details</Link>
                  </div>
                ))}
            </div>
            {colleges && colleges.length > 3 && (
              <>
                <button type="button" onClick={() => scroll(-1)} aria-label={`Previous ${title}`} className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-600 hover:text-[#0b4bd6] cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
                <button type="button" onClick={() => scroll(1)} aria-label={`Next ${title}`} className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-600 hover:text-[#0b4bd6] cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// Home page: Offline (on-campus) universities on top, Online universities in their own slider below.
export default function TopUniversitiesByCategory() {
  const offlineTabs = CATEGORY_TABS.map((label) => ({ label, query: CATEGORY_QUERY[label] }));
  const onlineTabs = ONLINE_TABS.map(([label, query]) => ({ label, query }));
  return (
    <>
      <UniversitySlider
        id="universities"
        title="Top Offline Universities"
        subtitle="On-campus programmes (full time)"
        icon={Building2}
        accent="bg-blue-50 text-[#0b4bd6]"
        mode="Full Time"
        tabs={offlineTabs}
        viewAllTo="/colleges?mode=Full%20Time"
        sampleFallback
      />
      <UniversitySlider
        id="online-universities"
        title="Top Online Universities"
        subtitle="UGC-entitled 100% online programmes"
        icon={Wifi}
        accent="bg-emerald-50 text-emerald-600"
        mode="Online,Distance"
        tabs={onlineTabs}
        viewAllTo="/colleges?mode=Online,Distance"
      />
    </>
  );
}
