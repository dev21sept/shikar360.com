import React from 'react';
import { matchLabel } from '../utils/matchScore';

// Circular "Best Match Score" gauge.
export default function MatchRing({ score, size = 64, stroke = 6, showCaption = true, className = '' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const { ring } = matchLabel(score);
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }} role="img" aria-label={`Best match score ${score}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5e7eb" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={ring} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-extrabold text-slate-900" style={{ fontSize: size * 0.26 }}>{score}%</span>
        {showCaption && size >= 56 && <span className="text-slate-500 mt-0.5" style={{ fontSize: Math.max(8, size * 0.12) }}>Best Match</span>}
      </div>
    </div>
  );
}

export function MatchChip({ score, className = '' }) {
  const l = matchLabel(score);
  return <span className={`inline-block px-2 py-0.5 rounded border text-[10.5px] font-bold ${l.tone} ${className}`}>{l.text}</span>;
}
