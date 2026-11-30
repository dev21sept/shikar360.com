import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check, Download, FileText, Wallet, Award, ChevronRight, ShieldCheck, Upload, CreditCard, Printer, BadgeCheck, GraduationCap,
} from 'lucide-react';
import StudentShell from '../components/student/StudentShell';
import { Panel, Pill, StageStepper, Toast } from '../components/student/parts';
import OfferLetterModal from '../components/student/OfferLetter';
import { CollegeLogo } from '../components/TopColleges';
import { useAuth } from '../context/AuthContext';
import { getApplication, acceptApplicationOffer } from '../services/api';
import { fmtDate } from '../utils/admission';
import { formatINR } from '../utils/college';
import { BRAND } from '../config/brand';

export default function AdmissionPaymentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [app, setApp] = useState(null);
  const [error, setError] = useState('');
  const [letter, setLetter] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState({ message: '', tone: 'success' });

  const load = useCallback(async () => {
    const res = await getApplication(id);
    if (res?.success) setApp(res.application); else setError(res?.message || 'Application not found');
  }, [id]);
  useEffect(() => { if (user) load(); }, [user, load]);

  const accept = async () => {
    setBusy(true);
    const res = await acceptApplicationOffer(app.id);
    setBusy(false);
    if (res?.success) { setApp(res.application); setToast({ message: 'Offer accepted! Pay the first instalment to confirm your seat.', tone: 'success' }); }
    else setToast({ message: res?.message || 'Could not accept the offer', tone: 'error' });
  };

  if (error) return <StudentShell active="/my/applications"><div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-600">{error}<div><Link to="/my/applications" className="mt-4 inline-block font-bold text-[#0b4bd6]">← My Applications</Link></div></div></StudentShell>;
  if (!app) return <StudentShell active="/my/applications"><div className="py-24 text-center text-sm text-slate-400">Loading...</div></StudentShell>;

  const offer = app.offer;
  if (!offer) {
    return (
      <StudentShell active="/my/applications" applicationNumber={app.applicationNumber}>
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <h1 className="text-lg font-extrabold text-[#0b1f4f]">No admission offer yet</h1>
          <p className="text-sm text-slate-500 mt-1">Your offer and fee details appear here once the university reviews your application.</p>
          <Link to={`/my/applications/${app.id}`} className="mt-5 inline-block px-5 py-2.5 rounded-md bg-[#0b4bd6] text-white text-sm font-bold">Track application</Link>
        </div>
      </StudentShell>
    );
  }

  const sum = app.paymentSummary;
  const accepted = !!offer.accepted;
  const next = sum.nextInstallment;
  const needDocs = Object.entries(app.documents || {}).filter(([, d]) => ['Rejected', 'Missing'].includes(d.status));
  const sch = offer.scholarship;
  const statusLabel = app.stage === 'Admission Confirmed' ? 'Admission Confirmed' : accepted ? 'Offer Accepted' : 'Offer Received';

  return (
    <StudentShell active="/my/applications" applicationNumber={app.applicationNumber}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <nav className="text-[11px] text-slate-500 mb-1"><Link to="/my/applications" className="hover:text-[#0b4bd6]">My Applications</Link> › <Link to={`/my/applications/${app.id}`} className="hover:text-[#0b4bd6]">Application Details</Link> › <span className="text-[#0b4bd6]">Admission &amp; Payment</span></nav>
          <h1 className="text-[24px] font-extrabold text-[#0b1f4f]">Admission &amp; Payment Dashboard</h1>
          <p className="text-[13px] text-slate-500">Track your payment, scholarship, and admission offer status</p>
        </div>
        <div className="text-[12px] text-right"><div className="text-slate-500">Current Status</div><Pill tone="bg-emerald-50 text-emerald-700">{statusLabel}</Pill></div>
      </div>
      {toast.message && <div className="mb-4"><Toast {...toast} onClose={() => setToast({ message: '' })} /></div>}

      {app.stage === 'Admission Confirmed' && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 flex flex-wrap items-center gap-4">
          <span className="w-14 h-14 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0"><Check className="w-8 h-8" strokeWidth={3} /></span>
          <div className="flex-1 min-w-[220px]">
            <h2 className="text-[20px] font-extrabold text-[#0b1f4f]">Admission Confirmed! Welcome to {app.college.name}</h2>
            <p className="text-[12.5px] text-slate-600">Your admission for {offer.program} ({offer.session}) has been confirmed.</p>
            {offer.rollNumber && <p className="mt-1 text-[12.5px] text-slate-700">Roll / Enrolment No.: <b className="text-[#0b1f4f]">{offer.rollNumber}</b></p>}
          </div>
          <button type="button" onClick={() => setLetter(true)} className="flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#0b3fbf] text-white text-[13px] font-bold cursor-pointer"><Download className="w-4 h-4" /> Download Admission Letter</button>
        </div>
      )}

      <Panel className="mb-4"><div className="py-2"><StageStepper current={app.stage} timeline={app.timeline} /></div></Panel>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <div className="grid lg:grid-cols-2 gap-4">
            <Panel>
              <div className="flex items-center gap-3"><CollegeLogo college={app.college} size={56} className="border border-slate-200" />
                <div><div className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0b1f4f]">{app.college.name}<BadgeCheck className="w-4 h-4 text-emerald-500" /></div><div className="text-[12px] text-slate-600">{offer.program}</div><div className="text-[11px] text-slate-500">Session: {offer.session}</div></div></div>
              <dl className="mt-4 space-y-2 text-[12px]">
                {[['Program', offer.program], ['Campus', [app.college.city, app.college.state].filter(Boolean).join(', ')], ['Study Mode', app.courseDetails?.studyMode], ['Admission Batch', offer.session], ['Offered On', fmtDate(offer.offeredAt)], ['Offer Valid Till', fmtDate(offer.validTill)]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-slate-800 text-right">{v || '—'}</dd></div>
                ))}
              </dl>
            </Panel>

            <Panel title="Offer Summary" action={<Pill tone="bg-emerald-50 text-emerald-700">{statusLabel}</Pill>}>
              <p className="text-[12px] text-slate-600">{accepted ? 'You have accepted this offer.' : 'Congratulations! You have received an admission offer.'}</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 p-3 text-[11.5px]">
                <div><dt className="text-slate-500">Offer Type</dt><dd className="font-bold">{offer.type}</dd></div>
                <div><dt className="text-slate-500">Admission Status</dt><dd className="font-bold text-emerald-600">{statusLabel}</dd></div>
                <div><dt className="text-slate-500">Next Step</dt><dd className="font-bold">{accepted ? (sum.fullyPaid ? 'Complete enrolment' : 'Pay Fee') : 'Accept Offer'}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {!accepted ? (
                  <button type="button" onClick={accept} disabled={busy} className="px-6 py-2.5 rounded-md bg-[#15803d] hover:bg-[#116530] disabled:opacity-60 text-white text-[13px] font-bold cursor-pointer">{busy ? 'Accepting...' : 'Accept Offer Now'}</button>
                ) : !sum.fullyPaid ? (
                  <button type="button" onClick={() => navigate(`/my/applications/${app.id}/pay`)} className="px-6 py-2.5 rounded-md bg-[#0b3fbf] hover:bg-[#0a3498] text-white text-[13px] font-bold cursor-pointer">Make Payment</button>
                ) : <Pill tone="bg-emerald-50 text-emerald-700">Fee paid in full</Pill>}
                <button type="button" onClick={() => setLetter(true)} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0b4bd6] hover:underline cursor-pointer">View Offer Letter <Download className="w-3.5 h-3.5" /></button>
              </div>
              {!accepted && <p className="mt-3 text-[11px] text-slate-400">This offer is valid till {fmtDate(offer.validTill)}.</p>}
            </Panel>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Panel title="Payment Details" action={<Link to="/my/payments" className="text-[11.5px] font-semibold text-[#0b4bd6] hover:underline">View Payment History</Link>}>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="grid grid-cols-4 gap-2 text-[11px]">
                  <div><div className="text-slate-500">Total Fee</div><div className="text-[14px] font-extrabold text-[#0b1f4f]">{formatINR(sum.netFee)}</div></div>
                  <div><div className="text-slate-500">Paid Amount</div><div className="text-[14px] font-extrabold text-emerald-600">{formatINR(sum.paid) || '₹0'}</div></div>
                  <div><div className="text-slate-500">Due Amount</div><div className="text-[14px] font-extrabold text-rose-600">{formatINR(sum.due) || '₹0'}</div></div>
                  <div><div className="text-slate-500">Last Date to Pay</div><div className="text-[12px] font-extrabold text-orange-600">{next ? fmtDate(next.dueDate) : '—'}</div></div>
                </div>
                <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${sum.percentPaid}%` }} /></div>
                <div className="text-right text-[10.5px] text-slate-500 mt-1">{sum.percentPaid}% Paid</div>
              </div>
              <h3 className="mt-4 text-[12px] font-bold text-slate-800">Fee Breakup</h3>
              <dl className="mt-1.5 text-[12px] space-y-1.5">
                {offer.feeBreakup.map((f) => <div key={f.label} className="flex justify-between"><dt className="text-slate-500">{f.label}</dt><dd className="font-semibold">{formatINR(f.amount)}</dd></div>)}
                {sch && <div className="flex justify-between text-emerald-700"><dt>{sch.name} ({sch.discountPct}%)</dt><dd className="font-semibold">- {formatINR(sch.amount)}</dd></div>}
                {offer.coupon && <div className="flex justify-between text-emerald-700"><dt>{offer.coupon.label}</dt><dd className="font-semibold">- {formatINR(offer.coupon.amount)}</dd></div>}
                <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold"><dt>Net Payable</dt><dd>{formatINR(sum.netFee)}</dd></div>
              </dl>
              <h3 className="mt-4 text-[12px] font-bold text-slate-800">Payment Schedule</h3>
              <div className="mt-1.5 divide-y divide-slate-100 text-[12px]">
                {sum.installments.map((i) => (
                  <div key={i.no} className="py-2 flex items-center gap-3">
                    <span className="w-24 text-slate-600">Instalment {i.no}</span>
                    <span className="flex-1 font-semibold">{formatINR(i.amount)}</span>
                    {i.status === 'Paid' ? <Pill tone="bg-emerald-50 text-emerald-700">Paid</Pill>
                      : i.status === 'Due' ? <span className="text-[11px] text-orange-600 font-semibold">Due {fmtDate(i.dueDate)}</span>
                        : <span className="text-[11px] text-slate-400">Due {fmtDate(i.dueDate)}</span>}
                    {i.status === 'Due' && accepted && <button type="button" onClick={() => navigate(`/my/applications/${app.id}/pay?option=installment`)} className="px-3 py-1 rounded bg-[#0b3fbf] text-white text-[11px] font-bold cursor-pointer">Pay Now</button>}
                  </div>
                ))}
              </div>
              {accepted && !sum.fullyPaid && (
                <div className="mt-3 flex items-center gap-3 rounded-lg bg-blue-50 border border-blue-100 px-3 py-2.5 text-[11.5px] text-slate-700">
                  <ShieldCheck className="w-4 h-4 text-[#0b4bd6] shrink-0" /><span className="flex-1">Pay securely with card, net banking, UPI or wallet.</span>
                  <button type="button" onClick={() => navigate(`/my/applications/${app.id}/pay`)} className="px-4 py-1.5 rounded bg-[#0b3fbf] text-white text-[11.5px] font-bold cursor-pointer">Make Payment</button>
                </div>
              )}
            </Panel>

            <Panel title="Scholarship Details" action={<Link to="/scholarships" className="text-[11.5px] font-semibold text-[#0b4bd6] hover:underline">View All Scholarships</Link>}>
              {sch ? (
                <>
                  <p className="flex items-center gap-2 rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-[12px] text-emerald-800"><Check className="w-4 h-4" strokeWidth={3} /> Congratulations! You are eligible for a scholarship.</p>
                  <dl className="mt-3 grid grid-cols-4 gap-2 text-[11.5px]">
                    <div><dt className="text-slate-500">Scholarship</dt><dd className="font-bold">{sch.name}</dd></div>
                    <div><dt className="text-slate-500">Amount</dt><dd className="font-bold">{formatINR(sch.amount)}</dd></div>
                    <div><dt className="text-slate-500">Discount</dt><dd className="font-bold">{sch.discountPct}%</dd></div>
                    <div><dt className="text-slate-500">Status</dt><dd><Pill tone="bg-emerald-50 text-emerald-700">{sch.status}</Pill></dd></div>
                  </dl>
                  <div className="mt-4 rounded-lg border border-slate-200 p-3 text-[12px]">
                    <div className="font-bold text-slate-800 mb-1">Criteria</div>
                    <div className="flex justify-between"><span className="text-slate-500">{sch.criteria.label}</span><span className="font-semibold">{sch.criteria.value}% (need {sch.criteria.required}%+) <span className="text-emerald-600">Eligible</span></span></div>
                  </div>
                  <p className="mt-3 flex items-center gap-2 rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11.5px] text-emerald-800"><Check className="w-3.5 h-3.5" /> The scholarship is already reflected in your net fee and instalments.</p>
                </>
              ) : (
                <div className="text-[12.5px] text-slate-600 py-4 text-center"><Award className="w-8 h-8 mx-auto text-slate-300" /><p className="mt-2">No merit scholarship matched your academic profile for this offer.</p><Link to="/scholarships" className="mt-2 inline-block font-bold text-[#0b4bd6]">Explore other scholarships</Link></div>
              )}
            </Panel>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Panel title="Additional Documents Required" action={needDocs.length ? <Pill tone="bg-rose-50 text-rose-700">{needDocs.length} pending</Pill> : null}>
              {needDocs.length === 0 ? <p className="text-[12px] text-slate-500">No additional documents are required right now.</p> : needDocs.map(([k]) => (
                <div key={k} className="flex items-center justify-between py-2 text-[12px]"><span className="font-semibold">{app.documentTypes.find((t) => t.key === k)?.label || k}</span><Link to={`/my/applications/${app.id}`} className="px-3 py-1 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[11px] font-bold hover:bg-blue-50">Upload</Link></div>
              ))}
            </Panel>
            <Panel title="Next Steps">
              <ul className="space-y-3 text-[12px]">
                {[
                  [FileText, 'Accept the admission offer', 'Confirm your seat by accepting the offer.', accepted],
                  [Wallet, 'Pay the admission fee', 'Pay on or before the due date to confirm admission.', app.stage === 'Admission Confirmed'],
                  [GraduationCap, 'Complete enrolment', 'Submit original documents and finish formalities at the campus.', false],
                ].map(([Icon, t, d, done]) => (
                  <li key={t} className="flex gap-3"><span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${done ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-[#0b4bd6]'}`}>{done ? <Check className="w-4 h-4" strokeWidth={3} /> : <Icon className="w-4 h-4" />}</span><div><div className="font-bold text-slate-800">{t}</div><div className="text-slate-500">{d}</div></div></li>
                ))}
              </ul>
            </Panel>
            <Panel title={`Why Choose ${BRAND.name}?`}>
              <ul className="space-y-2.5 text-[12px] text-slate-700">{['100% Secure & Verified Process', 'Expert Counsellor Support', 'Best College Options', 'Easy Admission & Support'].map((t) => <li key={t} className="flex gap-2"><Check className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={3} />{t}</li>)}</ul>
            </Panel>
          </div>

          {app.payments.length > 0 && (
            <Panel title="Payment History">
              <div className="overflow-x-auto"><table className="w-full text-[12px] min-w-[520px]"><thead className="text-left text-slate-500"><tr><th className="py-2">Date</th><th>Receipt</th><th>Method</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{app.payments.map((p) => <tr key={p.id}><td className="py-2">{fmtDate(p.paidAt || p.createdAt)}</td><td>{p.receiptNumber || '—'}</td><td>{p.instrument || p.method}</td><td><Pill tone={p.status === 'Success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}>{p.status}</Pill></td><td className="text-right font-semibold">{formatINR(p.amount)}</td></tr>)}</tbody></table></div>
            </Panel>
          )}
        </div>

        <aside className="space-y-4">
          <Panel title="Important Actions">
            <ul className="space-y-3">
              {[
                [Check, 'Accept Offer', 'Accept your admission offer', !accepted ? ['Accept Now', accept] : null],
                [CreditCard, 'Make Payment', 'Pay your admission fee', accepted && !sum.fullyPaid ? ['Pay Now', () => navigate(`/my/applications/${app.id}/pay`)] : null],
                [Upload, 'Upload Additional Documents', 'If requested by university', [ 'Upload', () => navigate(`/my/applications/${app.id}`)]],
                [Download, 'Download Offer Letter', 'Download your offer letter', ['Download', () => setLetter(true)]],
              ].map(([Icon, t, d, action]) => (
                <li key={t} className="flex items-center gap-3"><span className="w-8 h-8 rounded-lg bg-blue-50 text-[#0b4bd6] flex items-center justify-center shrink-0"><Icon className="w-4 h-4" /></span>
                  <div className="flex-1 min-w-0"><div className="text-[12.5px] font-bold text-slate-800">{t}</div><div className="text-[10.5px] text-slate-500">{d}</div></div>
                  {action && <button type="button" onClick={action[1]} className="px-2.5 py-1 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[11px] font-bold hover:bg-blue-50 cursor-pointer whitespace-nowrap">{action[0]}</button>}</li>
              ))}
            </ul>
          </Panel>

          <Panel title="Admission Offer Letter" action={<Pill tone="bg-emerald-50 text-emerald-700">Available</Pill>}>
            <button type="button" onClick={() => setLetter(true)} className="w-full rounded-lg border border-slate-200 bg-slate-50 p-4 text-left hover:border-[#0b4bd6] cursor-pointer">
              <div className="text-[11px] font-extrabold text-[#0b2a6f] truncate">{app.college.name}</div>
              <div className="mt-1 text-[10px] font-bold text-slate-500 uppercase">Offer of Admission</div>
              {[0, 1, 2, 3, 4].map((i) => <div key={i} className="mt-1.5 h-1.5 rounded bg-slate-200" style={{ width: `${95 - i * 12}%` }} />)}
            </button>
            <dl className="mt-3 space-y-1.5 text-[11.5px]">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Offer Letter No.</dt><dd className="font-semibold text-right break-all">{offer.letterNumber}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Issued On</dt><dd className="font-semibold">{fmtDate(offer.offeredAt)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Valid Till</dt><dd className="font-semibold">{fmtDate(offer.validTill)}</dd></div>
            </dl>
            <button type="button" onClick={() => setLetter(true)} className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12.5px] font-bold hover:bg-blue-50 cursor-pointer"><Printer className="w-4 h-4" /> Download Offer Letter</button>
          </Panel>
          <p className="text-[11px] text-slate-400 flex items-center gap-1">Need help? <a href={BRAND.phoneHref} className="font-bold text-[#0b4bd6]">{BRAND.phone}</a> <ChevronRight className="w-3 h-3" /></p>
        </aside>
      </div>

      {letter && <OfferLetterModal app={app} onClose={() => setLetter(false)} />}
    </StudentShell>
  );
}
