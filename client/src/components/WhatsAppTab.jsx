import React from 'react';
import { MessageCircle } from 'lucide-react';
import { BRAND, whatsappLink } from '../config/brand';

// Green vertical "Chat on WhatsApp" tab pinned to the right edge of the page.
const WhatsAppTab = () => (
  <div className="fixed right-0 top-[38%] -translate-y-1/2 z-40 shadow-2xl">
    <a
      href={whatsappLink('Hello Shikhar360, I want to know more about admissions and colleges')}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 bg-[#25D366] hover:bg-[#20ba59] text-white px-2.5 py-4 rounded-l-lg transition-all group select-none"
      style={{ writingMode: 'vertical-rl', textOrientation: 'mixed', transform: 'rotate(180deg)' }}
      title={`Chat on WhatsApp ${BRAND.phone}`}
    >
      <span className="text-xs font-bold tracking-wide">Chat on WhatsApp</span>
      <MessageCircle className="w-4 h-4 fill-white -rotate-90 group-hover:scale-110 transition-transform" />
    </a>
  </div>
);

export default WhatsAppTab;
