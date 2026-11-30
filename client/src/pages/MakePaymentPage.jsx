import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Check, Lock, CreditCard, Landmark, Smartphone, Wallet, Globe, ShieldCheck, Loader2, Printer, AlertTriangle, Repeat, BadgeIndianRupee, Headset,
} from 'lucide-react';
import StudentShell from '../components/student/StudentShell';
import { Panel, Toast } from '../components/student/parts';
import { PrintStyle } from '../components/student/OfferLetter';
import { CollegeLogo } from '../components/TopColleges';
import { useAuth } from '../context/AuthContext';
import { getApplication, payApplication } from '../services/api';
import { fmtDate, fmtDateTime, formatCardNumber, formatExpiry, luhnValid } from '../utils/admission';
import { formatINR } from '../utils/college';
import { BRAND, PAYMENTS_DEMO } from '../config/brand';

const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank', 'Bank of Baroda'];
const WALLETS = ['Paytm', 'PhonePe', 'Amazon Pay', 'Mobikwik'];

const METHODS = [
  { id: 'card', label: 'Credit / Debit Card', sub: 'Visa, MasterCard, RuPay', icon: CreditCard },
  { id: 'netbanking', label: 'Net Banking', sub: 'All major banks', icon: Landmark },
  { id: 'upi', label: 'UPI', sub: 'Pay using UPI ID', icon: Smartphone },
  { id: 'wallet', label: 'Wallets', sub: 'Pay using wallets', icon: Wallet },
  { id: 'international', label: 'International Payment', sub: 'For NRI / international cards', icon: Globe },
];

const newKey = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(16).slice(2)}`);

const input = 'w-full px-3 py-2.5 border border-slate-300 rounded-md text-[13px] bg-white placeholder-slate-400 focus:outline-hidden focus:border-[#0b4bd6]';

export default function MakePaymentPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const [app, setApp] = useState(null);
  const [error, setError] = useState('');
  const [option, setOption] = useState(params.get('option') === 'installment' ? 'installment' : 'full');
  const [method, setMethod] = useState('card');
  const [card, setCard] = useState({ number: '', name: '', expiry: '', cvv: '' });
  const [upiId, setUpiId] = useState('');
  const [bank, setBank] = useState('');
  const [wallet, setWallet] = useState('');
  const [paying, setPaying] = useState(false);
  const [failure, setFailure] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [idemKey, setIdemKey] = useState(newKey);

  const load = useCallback(async () => {
    const res = await getApplication(id);
    if (res?.success) setApp(res.application); else setError(res?.message || 'Application not found');
  }, [id]);
  useEffect(() => { if (user) load(); }, [user, load]);

  const sum = app?.paymentSummary;
  const amount = useMemo(() => {
    if (!sum) return 0;
    return option === 'full' ? sum.due : sum.nextInstallment?.payable || 0;
  }, [sum, option]);

  const isCardMethod = method === 'card' || method === 'international';

  const clientCheck = () => {
    if (isCardMethod) {
      const digits = card.number.replace(/\s/g, '');
      if (!luhnValid(digits)) return 'Enter a valid card number';
      if (!card.name.trim()) return 'Enter the card holder name';
      const m = card.expiry.match(/^(\d{2}) \/ (\d{2})$/);
      if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return 'Expiry must be MM / YY';
      if (!/^\d{3,4}$/.test(card.cvv)) return 'Enter a valid CVV';
    } else if (method === 'upi' && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) return 'Enter a valid UPI ID (e.g. name@bank)';
    else if (method === 'netbanking' && !bank) return 'Select your bank';
    else if (method === 'wallet' && !wallet) return 'Select a wallet';
    return '';
  };

  const pay = async () => {
    const problem = clientCheck();
    if (problem) { setFailure(problem); return; }
    setFailure('');
    setPaying(true);
    const details = isCardMethod ? { number: card.number.replace(/\s/g, ''), name: card.name, expiry: card.expiry, cvv: card.cvv }
      : method === 'upi' ? { upiId: upiId.trim() } : method === 'netbanking' ? { bank } : { wallet };
    const res = await payApplication(app.id, { option, method, details, idempotencyKey: idemKey });
    setPaying(false);
    setCard({ number: '', name: '', expiry: '', cvv: '' });   // never keep card data around after submitting
    if (res?.success) {
      setReceipt({ payment: res.payment, summary: res.summary });
      setIdemKey(newKey());
      load();
    } else {
      setFailure(res?.message || 'Payment failed. Please try again.');
      setIdemKey(newKey());   // a failed attempt may be retried as a fresh payment
    }
  };

  if (error) return <StudentShell active="/my/applications"><div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-600">{error}</div></StudentShell>;
  if (!app) return <StudentShell active="/my/applications"><div className="py-24 text-center text-sm text-slate-400">Loading checkout...</div></StudentShell>;

  const back = `/my/applications/${app.id}/admission`;
  const offer = app.offer;

  // ------------- receipt
  if (receipt) {
    const p = receipt.payment;
    return (
      <StudentShell active="/my/applications" applicationNumber={app.applicationNumber}>
        <PrintStyle />
        <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <span className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto"><Check className="w-9 h-9" strokeWidth={3} /></span>
          <h1 className="mt-4 text-[22px] font-extrabold text-[#0b1f4f]">Payment successful</h1>
          <p className="text-[13px] text-slate-500 mt-1">{app.stage === 'Admission Confirmed' ? 'Your seat is confirmed.' : 'Thank you! Your payment has been received.'}</p>
          <div id="print-area" className="mt-6 text-left rounded-lg border border-slate-200 p-4">
            <div className="text-[13px] font-extrabold text-[#0b2a6f] mb-2">{BRAND.name} — Payment Receipt</div>
            <dl className="text-[12.5px] space-y-1.5">
              {[['College', app.college.name], ['Application', app.applicationNumber], ['Receipt No.', p.receiptNumber], ['Transaction ID', p.transactionId], ['Paid via', p.instrument], ['Date', fmtDateTime(p.paidAt)], ['Amount', formatINR(p.amount)], ['Balance due', formatINR(receipt.summary.due) || '₹0']].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4"><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-slate-800 text-right break-all">{v}</dd></div>
              ))}
            </dl>
            {PAYMENTS_DEMO && <p className="mt-3 text-[10.5px] text-amber-700">Demo checkout — no real money was charged.</p>}
          </div>
          <div className="no-print mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => window.print()} className="flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[13px] font-bold hover:bg-blue-50 cursor-pointer"><Printer className="w-4 h-4" /> Print receipt</button>
            <Link to={back} className="px-5 py-2.5 rounded-md bg-[#0b3fbf] text-white text-[13px] font-bold">Go to Admission Dashboard</Link>
          </div>
        </div>
      </StudentShell>
    );
  }

  // ------------- not payable yet
  if (!offer?.accepted) {
    return (
      <StudentShell active="/my/applications" applicationNumber={app.applicationNumber}>
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <AlertTriangle className="w-9 h-9 mx-auto text-amber-500" />
          <h1 className="mt-3 text-lg font-extrabold text-[#0b1f4f]">Accept your admission offer first</h1>
          <p className="text-sm text-slate-500 mt-1">Payments open after you accept the offer on your admission dashboard.</p>
          <Link to={back} className="mt-5 inline-block px-5 py-2.5 rounded-md bg-[#0b4bd6] text-white text-sm font-bold">Go to Admission Dashboard</Link>
        </div>
      </StudentShell>
    );
  }
  if (sum.fullyPaid) {
    return (
      <StudentShell active="/my/applications" applicationNumber={app.applicationNumber}>
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <Check className="w-10 h-10 mx-auto text-emerald-500" strokeWidth={3} />
          <h1 className="mt-3 text-lg font-extrabold text-[#0b1f4f]">Your fee is paid in full</h1>
          <Link to={back} className="mt-5 inline-block px-5 py-2.5 rounded-md bg-[#0b4bd6] text-white text-sm font-bold">Back to Admission Dashboard</Link>
        </div>
      </StudentShell>
    );
  }

  const nextInst = sum.nextInstallment;
  const paymentFor = option === 'full' ? 'Tuition Fee — full payment' : `Tuition Fee — Instalment ${nextInst.no} of ${offer.installments.length}`;
  const lastDate = nextInst ? fmtDate(nextInst.dueDate) : '—';

  return (
    <StudentShell active="/my/applications" applicationNumber={app.applicationNumber}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <nav className="text-[11px] text-slate-500 mb-1"><Link to="/my/applications" className="hover:text-[#0b4bd6]">My Applications</Link> › <Link to={back} className="hover:text-[#0b4bd6]">Admission &amp; Payment</Link> › <span className="text-[#0b4bd6]">Make Payment</span></nav>
          <h1 className="text-[24px] font-extrabold text-[#0b1f4f]">Make Payment</h1>
          <p className="text-[13px] text-slate-500">Complete your payment securely to confirm your admission</p>
        </div>
        <div className="flex items-center gap-2 text-[11.5px] text-slate-600"><ShieldCheck className="w-5 h-5 text-emerald-500" /> Secure checkout</div>
      </div>

      {PAYMENTS_DEMO && <div className="mb-4"><Toast tone="warning" message="Demo checkout — this is a test payment page. No real money is charged. Use test card 4111 1111 1111 1111 (any future expiry, any CVV). A card ending 0002 is declined to test failures." /></div>}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="min-w-0 space-y-4">
          <Panel title="Choose Payment Option">
            <div className="grid lg:grid-cols-[250px_minmax(0,1fr)] gap-4">
              {/* left: plan + methods */}
              <div className="space-y-2">
                {[
                  { id: 'full', label: 'Pay Full Amount', sub: 'One-time payment', icon: BadgeIndianRupee },
                  { id: 'installment', label: 'EMI / Installment', sub: 'Pay in easy instalments', icon: Repeat },
                ].map((o) => (
                  <button key={o.id} type="button" onClick={() => setOption(o.id)} aria-pressed={option === o.id}
                    className={`w-full flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left cursor-pointer ${option === o.id ? 'border-[#0b4bd6] bg-blue-50/60' : 'border-slate-200 hover:border-[#0b4bd6]'}`}>
                    <o.icon className="w-5 h-5 text-[#0b4bd6]" /><span className="flex-1 leading-tight"><span className="block text-[12.5px] font-bold text-slate-900">{o.label}</span><span className="block text-[10.5px] text-slate-500">{o.sub}</span></span>
                    <span className={`w-4 h-4 rounded-full border-2 ${option === o.id ? 'border-[#0b4bd6] bg-[#0b4bd6] ring-2 ring-white ring-inset' : 'border-slate-300'}`} />
                  </button>
                ))}
                <div className="pt-1 text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Pay using</div>
                {METHODS.map((m) => (
                  <button key={m.id} type="button" onClick={() => { setMethod(m.id); setFailure(''); }} aria-pressed={method === m.id}
                    className={`w-full flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left cursor-pointer ${method === m.id ? 'border-[#0b4bd6] bg-blue-50/60' : 'border-slate-200 hover:border-[#0b4bd6]'}`}>
                    <m.icon className="w-5 h-5 text-slate-500" /><span className="leading-tight"><span className="block text-[12.5px] font-bold text-slate-900">{m.label}</span><span className="block text-[10.5px] text-slate-500">{m.sub}</span></span>
                  </button>
                ))}
              </div>

              {/* right: amount + method form */}
              <div className="grid md:grid-cols-2 gap-4 min-w-0">
                <div className="rounded-lg border border-slate-200 p-4">
                  <div className="text-[11.5px] text-slate-500">Payable Amount</div>
                  <div className="text-[26px] font-extrabold text-[#0b1f4f]">{formatINR(amount)}</div>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10.5px] font-bold">{sum.percentPaid}% Paid</span>
                  <dl className="mt-4 space-y-2 text-[12px]">
                    <div className="flex justify-between"><dt className="text-slate-500">Total Fee</dt><dd className="font-semibold">{formatINR(sum.totalFee)}</dd></div>
                    {sum.scholarship > 0 && <div className="flex justify-between text-emerald-700"><dt>(-) Scholarship</dt><dd className="font-semibold">{formatINR(sum.scholarship)}</dd></div>}
                    {sum.couponDiscount > 0 && <div className="flex justify-between text-emerald-700"><dt>(-) {offer.coupon?.label}</dt><dd className="font-semibold">{formatINR(sum.couponDiscount)}</dd></div>}
                    <div className="flex justify-between"><dt className="text-slate-500">(-) Amount Paid</dt><dd className="font-semibold">{formatINR(sum.paid) || '₹0'}</dd></div>
                    <div className="flex justify-between pt-2 border-t border-slate-200 font-extrabold"><dt>Amount to Pay Now</dt><dd>{formatINR(amount)}</dd></div>
                  </dl>
                  {option === 'installment' && <p className="mt-3 text-[11px] text-slate-500">Next instalment of {offer.installments.length}. Remaining after this: {formatINR(sum.due - amount) || '₹0'}.</p>}
                </div>

                <div className="rounded-lg border border-slate-200 p-4">
                  <h3 className="text-[13px] font-extrabold text-[#0b1f4f] mb-3">{METHODS.find((m) => m.id === method).label}</h3>
                  {isCardMethod && (
                    <div className="space-y-3">
                      {method === 'international' && <p className="text-[11px] text-slate-500">Cards issued outside India work here. Your bank may charge a currency-conversion fee.</p>}
                      <label className="block text-[11.5px] font-semibold text-slate-700">Card Number
                        <input value={card.number} onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })} inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" className={`${input} mt-1`} /></label>
                      <label className="block text-[11.5px] font-semibold text-slate-700">Card Holder Name
                        <input value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} autoComplete="cc-name" placeholder="Enter card holder name" className={`${input} mt-1`} /></label>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block text-[11.5px] font-semibold text-slate-700">Expiry Date
                          <input value={card.expiry} onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })} inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY" className={`${input} mt-1`} /></label>
                        <label className="block text-[11.5px] font-semibold text-slate-700">CVV
                          <input value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })} type="password" inputMode="numeric" autoComplete="cc-csc" placeholder="123" className={`${input} mt-1`} /></label>
                      </div>
                    </div>
                  )}
                  {method === 'upi' && <label className="block text-[11.5px] font-semibold text-slate-700">UPI ID<input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@bank" autoComplete="off" className={`${input} mt-1`} /></label>}
                  {method === 'netbanking' && <label className="block text-[11.5px] font-semibold text-slate-700">Select Bank<select value={bank} onChange={(e) => setBank(e.target.value)} className={`${input} mt-1`}><option value="">Choose your bank</option>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></label>}
                  {method === 'wallet' && <div className="space-y-2">{WALLETS.map((w) => <label key={w} className={`flex items-center gap-3 rounded-md border px-3 py-2 text-[12.5px] cursor-pointer ${wallet === w ? 'border-[#0b4bd6] bg-blue-50/50' : 'border-slate-200'}`}><input type="radio" name="wallet" checked={wallet === w} onChange={() => setWallet(w)} className="accent-[#0b4bd6]" />{w}</label>)}</div>}

                  {failure && <p role="alert" className="mt-3 flex items-start gap-2 rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-[12px] font-semibold text-rose-700"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />{failure}</p>}

                  <button type="button" onClick={pay} disabled={paying} className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-md bg-[#0b3fbf] hover:bg-[#0a3498] disabled:opacity-60 text-white text-[13.5px] font-bold cursor-pointer">
                    {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />} {paying ? 'Processing...' : `Pay ${formatINR(amount)} Securely`}
                  </button>
                  <p className="mt-2 text-[10.5px] text-slate-500 text-center">We never store your full card number or CVV.</p>
                </div>
              </div>
            </div>
          </Panel>

          <div className="grid sm:grid-cols-4 gap-3 rounded-xl bg-white border border-slate-200 p-4 text-[12px]">
            {[[ShieldCheck, '100% Secure Payments', 'Your data is protected'], [Check, 'Instant Confirmation', 'Receipt shown right away'], [Headset, '24/7 Support', 'We are here to help'], [BadgeIndianRupee, 'No Hidden Charges', 'Transparent fee structure']].map(([Icon, t, d]) => (
              <div key={t} className="flex items-center gap-3"><Icon className="w-6 h-6 text-[#0b4bd6] shrink-0" /><div><b className="block text-slate-800">{t}</b><span className="text-slate-500">{d}</span></div></div>
            ))}
          </div>
          <p className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-2.5 text-[11.5px] text-slate-700"><b>Note:</b> Once the payment is successful, your admission will be confirmed and you will receive a confirmation on your registered email / SMS / WhatsApp.</p>
        </div>

        <aside className="space-y-4">
          <Panel title="Payment Summary">
            <div className="flex items-center gap-3"><CollegeLogo college={app.college} size={44} className="border border-slate-200" /><div><div className="text-[13px] font-extrabold text-[#0b1f4f] leading-tight">{app.college.name}</div><div className="text-[11px] text-slate-500">{[app.college.city, app.college.state].filter(Boolean).join(', ')}</div></div></div>
            <div className="mt-3 text-[12px] font-semibold text-slate-700">{offer.program}<div className="text-[11px] font-normal text-slate-500">Session: {offer.session}</div></div>
            <dl className="mt-3 space-y-2 text-[12px]">
              <div className="flex justify-between"><dt className="text-slate-500">Total Fee</dt><dd className="font-semibold">{formatINR(sum.totalFee)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">(-) Amount Paid</dt><dd className="font-semibold text-emerald-600">{formatINR(sum.paid) || '₹0'}</dd></div>
              {sum.scholarship > 0 && <div className="flex justify-between"><dt className="text-slate-500">(-) Scholarship Discount</dt><dd className="font-semibold text-emerald-600">{formatINR(sum.scholarship)}</dd></div>}
              <div className="flex justify-between pt-2 border-t border-slate-200 text-[14px] font-extrabold"><dt>Amount to Pay Now</dt><dd>{formatINR(amount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Last Date to Pay</dt><dd className="font-semibold text-rose-600">{lastDate}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Payment For</dt><dd className="font-semibold text-right">{paymentFor}</dd></div>
            </dl>
          </Panel>
          <Panel title="Safe & Secure Payments">
            <p className="text-[11.5px] text-slate-600 leading-relaxed">Payments are processed over an encrypted connection. Card details are used only to complete this payment and are never saved on our servers. Only the card type and last 4 digits appear in your receipt.</p>
          </Panel>
          <Panel title="Payment Related Help">
            <p className="text-[11.5px] text-slate-500">Facing any issue with payment?</p>
            <a href={BRAND.phoneHref} className="mt-1 block text-[15px] font-extrabold text-[#0b1f4f]">{BRAND.phone}</a>
            <p className="text-[10.5px] text-slate-500">Mon - Sat (10 AM - 6 PM)</p>
          </Panel>
        </aside>
      </div>
    </StudentShell>
  );
}
