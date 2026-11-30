import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { BRAND } from '../config/brand';

// Text logo: EDU (navy) + SETU (orange) with the brand tagline underneath.
export default function Logo({ dark = false, size = 'md', showTagline = true }) {
  const big = size === 'lg';
  return (
    <Link to="/" className="inline-flex flex-col shrink-0 focus:outline-hidden" aria-label={`${BRAND.name} home`}>
      <span className={`flex items-center font-black tracking-tight leading-none ${big ? 'text-[34px]' : 'text-[28px]'}`}>
        <GraduationCap className={`${big ? 'w-8 h-8' : 'w-7 h-7'} mr-1 ${dark ? 'text-white' : 'text-[#0b2a6f]'}`} strokeWidth={2.4} />
        <span className={dark ? 'text-[#4f8cff]' : 'text-[#0b4bd6]'}>EDU</span>
        <span className="text-[#f97316]">SETU</span>
      </span>
      {showTagline && (
        <span className={`text-[11px] font-semibold tracking-wide mt-1 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
          {BRAND.tagline}
        </span>
      )}
    </Link>
  );
}
