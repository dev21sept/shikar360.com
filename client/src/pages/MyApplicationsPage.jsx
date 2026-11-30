import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowRight, PlusCircle } from 'lucide-react';
import StudentShell from '../components/student/StudentShell';
import { Pill } from '../components/student/parts';
import { CollegeLogo } from '../components/TopColleges';
import { getMyApplications } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { fmtDate, stageIndex, TRACK_STAGES } from '../utils/admission';

const stageTone = (a) => {
  if (a.isDraft) return 'bg-slate-100 text-slate-600';
  if (a.stage === 'Rejected') return 'bg-rose-50 text-rose-700';
  if (['Offer Received', 'Offer Accepted', 'Admission Confirmed'].includes(a.stage)) return 'bg-emerald-50 text-emerald-700';
  return 'bg-blue-50 text-blue-700';
};

export default function MyApplicationsPage() {
  const { user } = useAuth();
  const [apps, setApps] = useState(null);

  useEffect(() => {
    if (!user) return;
    getMyApplications().then((res) => setApps(res?.applications || []));
  }, [user]);

  return (
    <StudentShell active="/my/applications">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="text-[24px] font-extrabold text-[#0b1f4f]">My Applications</h1>
          <p className="text-[13px] text-slate-500">Track the status of your applications in real-time</p>
        </div>
        <Link to="/colleges" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0b3fbf] hover:bg-[#0a3498] text-white text-[12.5px] font-bold"><PlusCircle className="w-4 h-4" /> Apply to another college</Link>
      </div>

      {apps === null && user && <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-28 rounded-xl bg-slate-100 animate-pulse" />)}</div>}

      {apps && apps.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <span className="w-12 h-12 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center mx-auto"><FileText className="w-6 h-6" /></span>
          <h2 className="mt-3 text-base font-extrabold text-[#0b1f4f]">No applications yet</h2>
          <p className="text-sm text-slate-500 mt-1">Pick a college and click “Enquire / Apply Now” to start.</p>
          <Link to="/colleges" className="mt-5 inline-block px-6 py-2.5 rounded-lg bg-[#0b4bd6] text-white text-sm font-bold">Browse colleges</Link>
        </div>
      )}

      <div className="space-y-3">
        {(apps || []).map((a) => {
          const idx = Math.min(stageIndex(a.stage), TRACK_STAGES.length - 1);
          const pct = a.isDraft ? Math.round(((a.currentStep || 1) - 1) / 5 * 100) : Math.round(((idx + 1) / TRACK_STAGES.length) * 100);
          const to = a.isDraft ? `/colleges/${a.college?.slug}/apply?course=${a.courseId || ''}` : `/my/applications/${a.id}`;
          return (
            <article key={a.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-4">
              <CollegeLogo college={a.college || { name: '?' }} size={52} className="border border-slate-200" />
              <div className="flex-1 min-w-[220px]">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-extrabold text-[#0b1f4f]">{a.college?.name}</h2>
                  <Pill tone={stageTone(a)}>{a.isDraft ? `Draft · Step ${a.currentStep || 1} of 5` : a.stage}</Pill>
                </div>
                <p className="text-[12px] text-slate-500 mt-0.5">{a.course?.name || 'Course not selected'} · {a.applicationNumber}</p>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden max-w-sm"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
                <p className="text-[11px] text-slate-400 mt-1">{a.isDraft ? `Last saved ${fmtDate(a.updatedAt)}` : `Submitted ${fmtDate(a.submittedAt || a.createdAt)}`}</p>
              </div>
              <Link to={to} className="flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12.5px] font-bold hover:bg-blue-50">
                {a.isDraft ? 'Continue Application' : 'Track Application'} <ArrowRight className="w-4 h-4" />
              </Link>
            </article>
          );
        })}
      </div>
    </StudentShell>
  );
}
