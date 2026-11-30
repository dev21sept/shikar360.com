import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, UserRound, BadgeCheck, Briefcase, Award, ArrowUpRight } from 'lucide-react';
import { getPrograms } from '../services/api';
import { CollegeLogo } from './TopColleges';

// Who each group of programs is for, and where "View all programs" should lead.
const GROUPS = [
  { id: 'pg', label: 'PG Courses', sub: 'After Graduation', icon: GraduationCap, all: '/colleges?level=PG' },
  { id: 'ug', label: 'UG Courses', sub: 'After 12th', icon: UserRound, all: '/colleges?level=UG' },
  { id: 'certificate', label: 'Certificate', sub: 'Open to All', icon: BadgeCheck, all: '/colleges?level=Certificate,Diploma' },
  { id: 'executive', label: 'Executive Programs', sub: 'After Graduation', icon: Briefcase, all: '/colleges?category=Executive' },
  { id: 'doctorate', label: 'Doctorate', sub: 'After Postgraduation', icon: Award, all: '/colleges?level=PhD', section: 'Senior Level' },
];

const modeLabel = (m) => (m === 'Full Time' ? 'On Campus' : m);

export default function ProgramFinder({ onOpenCounselling }) {
  const [group, setGroup] = useState('pg');
  const [state, setState] = useState({ loading: true, programs: [], error: false });

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    getPrograms({ group, limit: 6 }).then((res) => {
      if (!alive) return;
      setState(res?.success ? { loading: false, programs: res.programs || [], error: false } : { loading: false, programs: [], error: true });
    });
    return () => { alive = false; };
  }, [group]);

  const current = GROUPS.find((g) => g.id === group);

  return (
    <section id="program-finder" className="py-5 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-gradient-to-br from-[#0b1f4f] via-[#0f2f7a] to-[#1d4ed8] p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-[250px_minmax(0,1fr)] gap-5 items-start">

            {/* Program Finder: pick who the programme is for */}
            <aside className="rounded-xl bg-white/10 border border-white/15 p-4 text-white">
              <h2 className="text-[18px] font-extrabold mb-3">Program Finder</h2>
              <div className="flex lg:flex-col gap-2 overflow-x-auto hide-scrollbar lg:overflow-visible">
                {GROUPS.map((g) => (
                  <React.Fragment key={g.id}>
                    {g.section && <p className="hidden lg:block mt-2 mb-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-200">{g.section}</p>}
                    <button
                      type="button"
                      onClick={() => setGroup(g.id)}
                      aria-pressed={group === g.id}
                      className={`shrink-0 flex items-center gap-3 rounded-lg px-3 py-2.5 text-left cursor-pointer transition-colors border ${
                        group === g.id ? 'bg-white/20 border-orange-400' : 'border-transparent hover:bg-white/10'}`}
                    >
                      <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0"><g.icon className="w-4 h-4" /></span>
                      <span className="leading-tight whitespace-nowrap"><span className="block text-[13px] font-bold">{g.label}</span><span className="block text-[10.5px] text-blue-100">{g.sub}</span></span>
                    </button>
                  </React.Fragment>
                ))}
              </div>
              <button type="button" onClick={onOpenCounselling} className="mt-4 w-full py-2.5 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white text-[13px] font-bold cursor-pointer">Talk to Counsellor</button>
            </aside>

            {/* Programmes for the selected group */}
            <div className="min-w-0">
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {state.loading && [0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-[210px] rounded-xl bg-white/20 animate-pulse" />)}
                {!state.loading && state.programs.map((p) => (
                  <article key={p.id} className="rounded-xl bg-white p-3 flex flex-col shadow-sm">
                    <div className="h-[72px] rounded-lg border border-slate-200 flex items-center justify-center gap-2.5 px-3">
                      <CollegeLogo college={p.college} size={44} className="border border-slate-100" />
                      <span className="text-[13px] font-extrabold text-[#0b1f4f] leading-tight line-clamp-2">{p.college.shortName || p.college.name}</span>
                    </div>
                    <p className="mt-2 text-[10.5px] text-slate-500 truncate">{p.college.name}</p>
                    <h3 className="mt-0.5 text-[14px] font-extrabold text-slate-900 leading-snug line-clamp-2 min-h-[38px]">{p.name}</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 text-[10.5px] font-semibold">{p.duration}</span>
                      <span className="px-2 py-0.5 rounded bg-violet-50 text-violet-600 text-[10.5px] font-semibold">{modeLabel(p.mode)}</span>
                    </div>
                    <Link to={`/colleges/${p.college.slug}/courses`} className="mt-auto pt-3">
                      <span className="flex items-center justify-center gap-1.5 w-full py-2 rounded-md bg-[#f97316] hover:bg-[#ea580c] text-white text-[12.5px] font-bold transition-colors">View Program <ArrowUpRight className="w-4 h-4" /></span>
                    </Link>
                  </article>
                ))}
              </div>

              {!state.loading && state.error && <p className="py-10 text-center text-sm text-blue-100">Could not load programs right now. Please try again.</p>}
              {!state.loading && !state.error && state.programs.length === 0 && <p className="py-10 text-center text-sm text-blue-100">No {current.label.toLowerCase()} listed yet.</p>}

              <div className="mt-4 text-right">
                <Link to={current.all} className="inline-flex items-center gap-1 text-[13px] font-semibold text-white hover:underline">View all programs <ArrowUpRight className="w-4 h-4" /></Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
