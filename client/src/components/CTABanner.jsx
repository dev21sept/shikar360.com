import React from 'react';
import { GraduationCap, Phone, ArrowRight, MessageCircle } from 'lucide-react';
import { BRAND, whatsappLink } from '../config/brand';

export default function CTABanner({ onOpenCounselling }) {
  return (
    <section className="py-5 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl bg-[#0b2a6f] text-white px-6 py-6 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5 text-center lg:text-left">
            <span className="hidden sm:flex w-20 h-16 items-center justify-center shrink-0">
              <GraduationCap className="w-14 h-14 text-amber-300" strokeWidth={1.6} />
            </span>
            <div>
              <h3 className="text-xl sm:text-[22px] font-extrabold leading-snug">Confused about your career or college?</h3>
              <p className="text-sm text-blue-100 mt-1">Talk to our education experts and get free guidance.</p>
              <button
                type="button"
                onClick={onOpenCounselling}
                className="mt-3 inline-flex items-center gap-1.5 px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold rounded-md text-[13px] cursor-pointer transition-colors"
              >
                Get Free Counselling <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 lg:pl-8 lg:border-l border-white/20">
            <a href={BRAND.phoneHref} className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full border border-white/30 flex items-center justify-center">
                <Phone className="w-5 h-5" />
              </span>
              <span className="leading-tight text-left">
                <span className="block text-xs text-blue-100">Call Us Now</span>
                <span className="block text-lg font-extrabold">{BRAND.phone}</span>
              </span>
            </a>
            <a
              href={whatsappLink('Hi Shikhar360, I want to know more about college admissions.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold rounded-md text-[13px] transition-colors"
            >
              <MessageCircle className="w-4 h-4 fill-current" /> Chat on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
