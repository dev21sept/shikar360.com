import React from 'react';
import { Check, FileText, Eye, Phone, Landmark, Award, XCircle } from 'lucide-react';
import { TRACK_STAGES, stageIndex, fmtDate } from '../../utils/admission';

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`bg-white rounded-xl border border-slate-200 p-4 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-3">
          {title && <h2 className="text-[15px] font-extrabold text-[#0b1f4f]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Pill({ children, tone = 'bg-blue-50 text-blue-700' }) {
  return <span className={`inline-block px-2.5 py-0.5 rounded text-[10.5px] font-bold ${tone}`}>{children}</span>;
}

const STAGE_ICONS = [Check, Eye, FileText, Phone, Landmark, Award];

// Horizontal stage tracker. `current` = stage id of the application; `timeline` supplies the dates.
export function StageStepper({ current, timeline = [], rejected = false }) {
  const idx = Math.min(stageIndex(current), TRACK_STAGES.length - 1);
  const dateOf = (id) => {
    const ev = [...timeline].reverse().find((t) => t.stage === id);
    return ev ? fmtDate(ev.at) : null;
  };
  return (
    <ol className="flex items-start">
      {TRACK_STAGES.map((s, i) => {
        const done = i < idx || (i === idx && stageIndex(current) >= TRACK_STAGES.length);
        const isCurrent = i === idx && !done;
        const Icon = STAGE_ICONS[i];
        const stopped = rejected && i === idx;
        return (
          <li key={s.id} className="flex-1 flex flex-col items-center text-center relative min-w-0">
            {i > 0 && <span className={`absolute top-5 right-1/2 w-full h-0.5 -z-0 ${i <= idx ? 'bg-emerald-400' : 'border-t-2 border-dashed border-slate-300'}`} />}
            <span className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center border-2 ${
              stopped ? 'bg-rose-500 border-rose-500 text-white'
                : done ? 'bg-emerald-500 border-emerald-500 text-white'
                  : isCurrent ? 'bg-[#0b3fbf] border-[#0b3fbf] text-white ring-4 ring-blue-100'
                    : 'bg-white border-slate-300 text-slate-400'}`}>
              {stopped ? <XCircle className="w-5 h-5" /> : done ? <Check className="w-5 h-5" strokeWidth={3} /> : <Icon className="w-5 h-5" />}
            </span>
            <span className={`mt-2 text-[11px] font-semibold leading-tight px-1 ${done || isCurrent ? 'text-[#0b1f4f]' : 'text-slate-500'}`}>{s.label}</span>
            <span className="text-[10px] text-slate-400 mt-0.5">{dateOf(s.id) || (i <= idx ? '' : 'Pending')}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Toast({ message, tone = 'success', onClose }) {
  if (!message) return null;
  const tones = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    error: 'bg-rose-50 border-rose-200 text-rose-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
  };
  return (
    <div role="status" className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-2.5 text-[12.5px] font-semibold ${tones[tone]}`}>
      <span>{message}</span>
      {onClose && <button type="button" onClick={onClose} className="opacity-60 hover:opacity-100 cursor-pointer" aria-label="Dismiss">✕</button>}
    </div>
  );
}
