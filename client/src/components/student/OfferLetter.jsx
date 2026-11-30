import React from 'react';
import { X, Printer } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { formatINR } from '../../utils/college';
import { fmtDate } from '../../utils/admission';

// Print only the element with id="print-area" (used for the offer letter and payment receipts).
export function PrintStyle() {
  return (
    <style>{`@media print {
      body * { visibility: hidden !important; }
      #print-area, #print-area * { visibility: visible !important; }
      #print-area { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; }
      .no-print { display: none !important; }
    }`}</style>
  );
}

// Offer letter generated from the offer data. "Download" uses the browser's print dialog (Save as PDF).
export default function OfferLetterModal({ app, onClose }) {
  const offer = app.offer;
  const name = app.personalDetails?.fullName || 'Student';
  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/60 overflow-y-auto p-4" onClick={onClose}>
      <PrintStyle />
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="no-print flex items-center justify-between px-5 py-3 border-b border-slate-200">
          <h3 className="text-[15px] font-extrabold text-[#0b1f4f]">Admission Offer Letter</h3>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 rounded-md bg-[#0b3fbf] text-white text-[12px] font-bold cursor-pointer"><Printer className="w-4 h-4" /> Print / Save as PDF</button>
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="w-5 h-5" /></button>
          </div>
        </div>
        <div id="print-area" className="p-8 text-[13px] text-slate-800 leading-relaxed">
          <div className="flex items-start justify-between border-b-2 border-[#0b2a6f] pb-4">
            <div><div className="text-[20px] font-extrabold text-[#0b2a6f]">{app.college.name}</div><div className="text-[12px] text-slate-500">{[app.college.city, app.college.state].filter(Boolean).join(', ')}</div></div>
            <div className="text-right text-[11.5px] text-slate-500"><div>Letter No.</div><div className="font-bold text-slate-800">{offer.letterNumber}</div><div className="mt-1">Issued on {fmtDate(offer.offeredAt)}</div></div>
          </div>
          <h2 className="mt-5 text-center text-[16px] font-extrabold tracking-wide uppercase text-[#0b2a6f]">Offer of Admission — {offer.type}</h2>
          <p className="mt-4">Dear <b>{name}</b>,</p>
          <p className="mt-2">We are pleased to offer you admission to <b>{offer.program}</b> for the academic session <b>{offer.session}</b> at {app.college.name}, subject to verification of your original documents. Application No. <b>{app.applicationNumber}</b>.</p>

          <table className="mt-4 w-full text-[12.5px] border border-slate-300">
            <tbody>
              {offer.feeBreakup.map((f) => <tr key={f.label} className="border-b border-slate-200"><td className="px-3 py-2">{f.label}</td><td className="px-3 py-2 text-right">{formatINR(f.amount)}</td></tr>)}
              {offer.scholarship && <tr className="border-b border-slate-200 text-emerald-700"><td className="px-3 py-2">{offer.scholarship.name} ({offer.scholarship.discountPct}%)</td><td className="px-3 py-2 text-right">- {formatINR(offer.scholarship.amount)}</td></tr>}
              {offer.coupon && <tr className="border-b border-slate-200 text-emerald-700"><td className="px-3 py-2">{offer.coupon.label}</td><td className="px-3 py-2 text-right">- {formatINR(offer.coupon.amount)}</td></tr>}
              <tr className="bg-slate-50 font-bold"><td className="px-3 py-2">Net Payable Fee</td><td className="px-3 py-2 text-right">{formatINR(offer.netFee)}</td></tr>
            </tbody>
          </table>

          <h3 className="mt-4 font-bold">Payment schedule</h3>
          <ul className="mt-1 list-disc pl-5 text-[12.5px]">{offer.installments.map((i) => <li key={i.no}>Instalment {i.no}: {formatINR(i.amount)} — due by {fmtDate(i.dueDate)}</li>)}</ul>

          <h3 className="mt-4 font-bold">Terms</h3>
          <ol className="mt-1 list-decimal pl-5 text-[12.5px] space-y-1">
            <li>This offer is valid until <b>{fmtDate(offer.validTill)}</b>. Accept it and pay the first instalment to confirm your seat.</li>
            <li>The offer is conditional on verification of original documents at the time of admission.</li>
            <li>Fees are indicative of the programme fee and may be revised by the university; the university's official fee notice prevails.</li>
          </ol>
          <p className="mt-6">Regards,<br /><b>Admissions Office</b><br />{app.college.name}</p>
          <p className="mt-6 text-[10.5px] text-slate-400 border-t border-slate-200 pt-3">Generated via {BRAND.name}. This is a system-generated summary of the offer shown in your admission dashboard.</p>
        </div>
      </div>
    </div>
  );
}
