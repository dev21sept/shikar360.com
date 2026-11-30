import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2, Printer, Upload, PhoneCall, UploadCloud, ArrowRight, Bell, Mail, MessageCircle, Smartphone, Eye, Info, ExternalLink,
} from 'lucide-react';
import StudentShell from '../components/student/StudentShell';
import { Panel, Pill, StageStepper, Toast } from '../components/student/parts';
import { CollegeLogo } from '../components/TopColleges';
import { useAuth } from '../context/AuthContext';
import {
  getApplication, getNotificationsByChannel, getNotificationPrefs, saveNotificationPrefs, uploadApplicationDocument,
  demoAdvanceApplication, markAllNotificationsRead,
} from '../services/api';
import { TRACK_STAGES, fmtDate, fmtDateTime, docTone, readFileAsBase64, stageIndex } from '../utils/admission';

const CHANNEL_META = {
  app: { icon: Bell, tone: 'text-[#0b4bd6] bg-blue-50' },
  whatsapp: { icon: MessageCircle, tone: 'text-emerald-600 bg-emerald-50' },
  email: { icon: Mail, tone: 'text-[#0b4bd6] bg-blue-50' },
  sms: { icon: Smartphone, tone: 'text-violet-600 bg-violet-50' },
};

const PENDING_TEXT = {
  'Under Review': 'Your application will be reviewed by the admission team.',
  'Document Verification': 'Your documents will be verified by the university.',
  'Counsellor Call': 'Our counsellor will connect with you soon.',
  'University Review': 'The university will review your application.',
  'Offer Received': 'You will receive the admission decision.',
};

function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${on ? 'bg-[#0b4bd6]' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export default function ApplicationTrackerPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { user, setCounsellingModalOpen } = useAuth();
  const [app, setApp] = useState(null);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState([]);
  const [channel, setChannel] = useState('all');
  const [prefs, setPrefs] = useState(null);
  const [contact, setContact] = useState({});
  const [showDetails, setShowDetails] = useState(false);
  const [toast, setToast] = useState({ message: '', tone: 'success' });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const pendingKey = useRef(null);

  const load = useCallback(async () => {
    const res = await getApplication(id);
    if (res?.success) setApp(res.application); else setError(res?.message || 'Application not found');
  }, [id]);

  const loadNotes = useCallback(async (ch) => {
    const res = await getNotificationsByChannel(ch, 4);
    setNotes(res?.notifications || []);
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    getNotificationPrefs().then((r) => { if (r?.success) { setPrefs(r.preferences); setContact(r.contact || {}); } });
  }, [user, load]);
  useEffect(() => { if (user) loadNotes(channel); }, [user, channel, loadNotes]);

  const togglePref = async (key, value) => {
    const before = prefs;
    setPrefs({ ...prefs, [key]: value });
    const res = await saveNotificationPrefs({ [key]: value });
    if (!res?.success) { setPrefs(before); setToast({ message: 'Could not save preference', tone: 'error' }); }
  };

  const onUploadMissing = async (file) => {
    const key = pendingKey.current;
    const type = app.documentTypes.find((d) => d.key === key);
    if (!file || !type) return;
    if (!type.accept.includes(file.type) || file.size > type.maxMB * 1024 * 1024) { setToast({ message: `${type.label}: allowed ${type.formats}`, tone: 'error' }); return; }
    setBusy(true);
    const data = await readFileAsBase64(file);
    const res = await uploadApplicationDocument(app.id, { key, fileName: file.name, mimeType: file.type, data });
    setBusy(false);
    if (res?.success) { setApp(res.application); setToast({ message: 'Document uploaded. It will be verified shortly.', tone: 'success' }); }
    else setToast({ message: res?.message || 'Upload failed', tone: 'error' });
  };

  const advance = async () => {
    setBusy(true);
    const res = await demoAdvanceApplication(app.id);
    setBusy(false);
    if (res?.success) { setApp(res.application); loadNotes(channel); } else setToast({ message: res?.message || 'Nothing to advance', tone: 'error' });
  };

  if (error) {
    return <StudentShell active="/my/applications"><div className="bg-white rounded-xl border border-slate-200 p-10 text-center"><p className="text-sm text-slate-600">{error}</p><Link to="/my/applications" className="mt-4 inline-block text-sm font-bold text-[#0b4bd6]">← Back to My Applications</Link></div></StudentShell>;
  }
  if (!app) return <StudentShell active="/my/applications"><div className="py-24 text-center text-sm text-slate-400">Loading your application...</div></StudentShell>;
  if (app.isDraft) {
    return <StudentShell active="/my/applications"><div className="bg-white rounded-xl border border-slate-200 p-10 text-center"><p className="text-sm text-slate-600">This application hasn't been submitted yet.</p><Link to={`/colleges/${app.college?.slug}/apply`} className="mt-4 inline-block px-5 py-2.5 rounded-md bg-[#0b4bd6] text-white text-sm font-bold">Continue application</Link></div></StudentShell>;
  }

  const rejected = app.stage === 'Rejected';
  const idx = stageIndex(app.stage);
  const last = [...(app.timeline || [])].pop();
  const postOffer = idx >= TRACK_STAGES.length - 1;
  const justSubmitted = params.get('submitted') === '1';
  const docRows = app.documentTypes.filter((t) => app.documents[t.key] || t.required).map((t) => ({ t, d: app.documents[t.key] }));
  const needAttention = docRows.filter(({ d, t }) => (!d && t.required) || ['Rejected', 'Missing'].includes(d?.status));
  const pendingStages = rejected ? [] : TRACK_STAGES.slice(Math.min(idx + 1, TRACK_STAGES.length)).filter((s) => !(app.timeline || []).some((e) => e.stage === s.id));

  return (
    <StudentShell active="/my/applications" applicationNumber={app.applicationNumber}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <nav className="text-[11px] text-slate-500 mb-1"><Link to="/dashboard/student" className="hover:text-[#0b4bd6]">Dashboard</Link> › <Link to="/my/applications" className="hover:text-[#0b4bd6]">My Applications</Link> › <span className="text-[#0b4bd6]">Application Details</span></nav>
          <h1 className="text-[24px] font-extrabold text-[#0b1f4f]">My Application</h1>
          <p className="text-[13px] text-slate-500">Track your application status in real-time</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-[12px] font-semibold text-slate-700 hover:border-[#0b4bd6] cursor-pointer"><Printer className="w-4 h-4" /> Download Application</button>
        </div>
      </div>

      {justSubmitted && <div className="mb-4"><Toast message="Application submitted successfully! We've sent you a confirmation." tone="success" /></div>}
      {toast.message && <div className="mb-4"><Toast {...toast} onClose={() => setToast({ message: '' })} /></div>}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <div className={`rounded-xl border p-4 flex flex-wrap items-center gap-4 ${rejected ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50/60 border-emerald-200'}`}>
            <span className={`w-12 h-12 rounded-full flex items-center justify-center text-white shrink-0 ${rejected ? 'bg-rose-500' : 'bg-emerald-500'}`}><CheckCircle2 className="w-7 h-7" /></span>
            <div className="flex-1 min-w-[200px]">
              <div className="text-[12px] text-slate-600">Your application is</div>
              <div className="flex items-center gap-2 flex-wrap"><span className="text-[22px] font-extrabold text-[#0b1f4f] leading-tight">{rejected ? 'Not successful' : app.stage}</span><Pill tone={rejected ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}>{rejected ? 'Closed' : postOffer ? 'Offer stage' : 'In Progress'}</Pill></div>
              <p className="text-[12px] text-slate-600 mt-0.5">{rejected ? 'Please speak to a counsellor about other options.' : 'Our team is processing your application. You will be notified of every update.'}</p>
            </div>
            <dl className="flex gap-6 text-[12px]">
              <div><dt className="text-slate-500">Application ID</dt><dd className="font-extrabold text-[#0b1f4f]">{app.applicationNumber}</dd></div>
              <div><dt className="text-slate-500">Applied On</dt><dd className="font-extrabold text-[#0b1f4f]">{fmtDateTime(app.submittedAt)}</dd></div>
              <div className="hidden sm:block"><dt className="text-slate-500">Last Updated</dt><dd className="font-extrabold text-[#0b1f4f]">{fmtDateTime(last?.at || app.updatedAt)}</dd></div>
            </dl>
          </div>

          <Panel title="Admission Progress" action={<span className="text-[11px] text-slate-500">Overall Status <Pill tone="bg-blue-50 text-blue-700">{app.stage}</Pill></span>}>
            <div className="py-2"><StageStepper current={app.stage} timeline={app.timeline} rejected={rejected} /></div>
          </Panel>

          <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-4">
            <Panel title="Application Details">
              <div className="flex flex-wrap gap-4">
                <div className="flex-1 min-w-[200px]">
                  <div className="flex items-center gap-3"><CollegeLogo college={app.college} size={56} className="border border-slate-200" />
                    <div className="min-w-0"><div className="text-[14px] font-extrabold text-[#0b1f4f] leading-tight">{app.college.name}</div><div className="text-[11.5px] text-slate-500">{[app.college.city, app.college.state].filter(Boolean).join(', ')}</div>
                      <div className="text-[12px] font-semibold text-slate-700 mt-1">{app.course?.name}</div><div className="text-[11px] text-slate-500">Session: {app.courseDetails?.session || '—'}</div></div></div>
                  <button type="button" onClick={() => setShowDetails((v) => !v)} className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-[12px] font-bold hover:bg-blue-50 cursor-pointer print:hidden"><Eye className="w-4 h-4" /> {showDetails ? 'Hide Application' : 'View Application'}</button>
                </div>
                <dl className="text-[11.5px] space-y-1.5 min-w-[170px]">
                  {[['Application ID', app.applicationNumber], ['Applied On', fmtDate(app.submittedAt)], ['Applied By', app.personalDetails?.fullName], ['Email', app.personalDetails?.email], ['Mobile', app.personalDetails?.mobile && `+91 ${app.personalDetails.mobile}`]].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-slate-800 text-right break-all">{v || '—'}</dd></div>
                  ))}
                </dl>
              </div>
              {showDetails && (
                <div className="mt-4 pt-4 border-t border-slate-100 grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[12px]">
                  {[['Date of Birth', app.personalDetails?.dob], ['Gender', app.personalDetails?.gender], ['Category', app.personalDetails?.category], ['City / State', [app.personalDetails?.city, app.personalDetails?.state].filter(Boolean).join(', ')],
                    ['10th', `${app.academicDetails?.board10 || '—'} · ${app.academicDetails?.percentage10 ?? '—'}%`], ['12th', `${app.academicDetails?.board12 || '—'} · ${app.academicDetails?.percentage12 ?? '—'}%`],
                    ['Study Mode', app.courseDetails?.studyMode], ['Specialization', app.courseDetails?.specialization || '—']].map(([k, v]) => <div key={k} className="flex gap-3"><span className="w-24 text-slate-500 shrink-0">{k}</span><span className="font-semibold text-slate-800">{v || '—'}</span></div>)}
                </div>
              )}
            </Panel>

            <Panel title="Current Status" action={<Pill tone={rejected ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}>{app.stage}</Pill>}>
              <p className="text-[12.5px] text-slate-600">{last?.message || 'Your application is being processed.'}</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-[12px]"><div><dt className="text-slate-500">Last Update</dt><dd className="font-semibold">{fmtDateTime(last?.at || app.updatedAt)}</dd></div><div><dt className="text-slate-500">Updated By</dt><dd className="font-semibold">Admissions Team</dd></div></dl>
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-[12px] text-slate-700"><Info className="w-4 h-4 text-[#0b4bd6] shrink-0 mt-0.5" /> {postOffer ? 'You have an admission offer. Review it and complete your payment to confirm your seat.' : 'We usually take 3-5 working days to review applications. You will be notified once there is an update.'}</p>
              {postOffer && <Link to={`/my/applications/${app.id}/admission`} className="mt-3 flex items-center justify-center gap-2 py-2.5 rounded-md bg-[#f97316] hover:bg-[#ea580c] text-white text-[13px] font-bold print:hidden">View Offer &amp; Payments <ArrowRight className="w-4 h-4" /></Link>}
              {import.meta.env.DEV && !postOffer && !rejected && (
                <button type="button" onClick={advance} disabled={busy} className="mt-3 w-full py-2 rounded-md border border-dashed border-slate-400 text-[11.5px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50 print:hidden">Demo only: simulate next stage →</button>
              )}
            </Panel>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Panel title="Application Timeline">
              <ol className="space-y-4">
                {(app.timeline || []).map((e, i) => (
                  <li key={`${e.stage}-${i}`} className="flex gap-3">
                    <span className="mt-1 w-3 h-3 rounded-full bg-[#0b3fbf] ring-4 ring-blue-100 shrink-0" />
                    <div className="flex-1 min-w-0"><div className="flex justify-between gap-2"><span className="text-[12.5px] font-bold text-[#0b1f4f]">{e.title}</span><span className="text-[10.5px] text-slate-400 shrink-0">{fmtDateTime(e.at)}</span></div><p className="text-[11.5px] text-slate-500">{e.message}</p></div>
                  </li>
                ))}
                {pendingStages.map((s) => (
                  <li key={s.id} className="flex gap-3">
                    <span className="mt-1 w-3 h-3 rounded-full border-2 border-slate-300 bg-white shrink-0" />
                    <div className="flex-1"><div className="flex justify-between"><span className="text-[12.5px] font-semibold text-slate-600">{s.label}</span><span className="text-[10.5px] text-slate-400">Pending</span></div><p className="text-[11.5px] text-slate-400">{PENDING_TEXT[s.id]}</p></div>
                  </li>
                ))}
              </ol>
            </Panel>

            <Panel title="Documents Status" action={needAttention.length ? <Pill tone="bg-rose-50 text-rose-700">{needAttention.length} need attention</Pill> : <Pill tone="bg-emerald-50 text-emerald-700">All good</Pill>}>
              <div className="divide-y divide-slate-100">
                {docRows.map(({ t, d }) => {
                  const status = d?.status || 'Missing';
                  const canUpload = ['Rejected', 'Missing'].includes(status);
                  return (
                    <div key={t.key} className="py-2.5 flex items-center gap-3">
                      <div className="flex-1 min-w-0"><div className="text-[12.5px] font-semibold text-slate-800">{t.label}</div><div className="text-[10.5px] text-slate-400 truncate">{d?.fileName || 'Not uploaded'}{d?.remarks ? ` · ${d.remarks}` : ''}</div></div>
                      {canUpload && <button type="button" disabled={busy} onClick={() => { pendingKey.current = t.key; fileRef.current?.click(); }} className="px-2.5 py-1 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[10.5px] font-bold hover:bg-blue-50 cursor-pointer print:hidden">Upload</button>}
                      <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${docTone(status)}`}>{status}</span>
                    </div>
                  );
                })}
              </div>
              <input ref={fileRef} type="file" hidden accept="application/pdf,image/jpeg,image/png" onChange={(e) => { onUploadMissing(e.target.files?.[0]); e.target.value = ''; }} />
            </Panel>
          </div>
        </div>

        <aside className="space-y-4 print:hidden">
          <Panel title="Important Actions">
            <ul className="space-y-3">
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center shrink-0"><Upload className="w-4 h-4" /></span><div className="flex-1 min-w-0"><div className="text-[12.5px] font-bold text-slate-800">Upload Missing Documents</div><div className="text-[10.5px] text-slate-500">{needAttention.length} document{needAttention.length === 1 ? '' : 's'} pending</div></div>
                <button type="button" onClick={() => { const t = needAttention[0]?.t; if (t) { pendingKey.current = t.key; fileRef.current?.click(); } else setToast({ message: 'No documents need attention right now.', tone: 'success' }); }} className="px-3 py-1.5 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[11px] font-bold hover:bg-blue-50 cursor-pointer">Upload Now</button></li>
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><PhoneCall className="w-4 h-4" /></span><div className="flex-1"><div className="text-[12.5px] font-bold text-slate-800">Book Counselling Call</div><div className="text-[10.5px] text-slate-500">Talk to our expert counsellor</div></div>
                <button type="button" onClick={() => setCounsellingModalOpen(true)} className="px-3 py-1.5 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[11px] font-bold hover:bg-blue-50 cursor-pointer">Book Now</button></li>
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-blue-50 text-[#0b4bd6] flex items-center justify-center shrink-0"><Printer className="w-4 h-4" /></span><div className="flex-1"><div className="text-[12.5px] font-bold text-slate-800">Download Application</div><div className="text-[10.5px] text-slate-500">Print or save as PDF</div></div>
                <button type="button" onClick={() => window.print()} className="px-3 py-1.5 rounded border border-[#0b4bd6] text-[#0b4bd6] text-[11px] font-bold hover:bg-blue-50 cursor-pointer">Download</button></li>
              {postOffer && <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><UploadCloud className="w-4 h-4" /></span><div className="flex-1"><div className="text-[12.5px] font-bold text-slate-800">Offer &amp; Payment</div><div className="text-[10.5px] text-slate-500">Accept offer and pay fee</div></div>
                <Link to={`/my/applications/${app.id}/admission`} className="px-3 py-1.5 rounded bg-[#0b3fbf] text-white text-[11px] font-bold">Open</Link></li>}
            </ul>
          </Panel>

          <Panel title="Notifications" action={<button type="button" onClick={async () => { await markAllNotificationsRead(); loadNotes(channel); }} className="text-[11px] font-semibold text-[#0b4bd6] hover:underline cursor-pointer">Mark all as read</button>}>
            <select value={channel} onChange={(e) => setChannel(e.target.value)} className="mb-3 w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-[12px] bg-white" aria-label="Filter notifications">
              <option value="all">All</option><option value="app">In-app</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="sms">SMS</option>
            </select>
            <div className="space-y-2.5">
              {notes.length === 0 && <p className="text-[12px] text-slate-400 py-3 text-center">No notifications yet.</p>}
              {notes.map((n) => {
                const meta = CHANNEL_META[n.channel] || CHANNEL_META.app;
                return (
                  <div key={n.id} className={`flex gap-3 rounded-lg border p-3 ${n.isRead ? 'border-slate-200' : 'border-emerald-200 bg-emerald-50/40'}`}>
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${meta.tone}`}><meta.icon className="w-4 h-4" /></span>
                    <div className="min-w-0"><div className="text-[12px] font-bold text-slate-900">{n.title}</div><p className="text-[11px] text-slate-600 leading-snug line-clamp-2">{n.message}</p><div className="text-[10px] text-slate-400 mt-0.5">{fmtDateTime(n.createdAt)}</div></div>
                  </div>
                );
              })}
            </div>
            <Link to="/my/notifications" className="mt-3 flex items-center justify-end gap-1 text-[12px] font-semibold text-[#0b4bd6] hover:underline">View All Notifications <ArrowRight className="w-3.5 h-3.5" /></Link>
          </Panel>

          <Panel title="Stay Updated">
            <p className="text-[11.5px] text-slate-500 mb-3">Choose how you want to receive updates about your application.</p>
            {prefs && [['email', 'Email Updates', contact.email, Mail], ['sms', 'SMS Updates', contact.phone && `+91 ${String(contact.phone).slice(-10)}`, Smartphone], ['whatsapp', 'WhatsApp Updates', contact.phone && `+91 ${String(contact.phone).slice(-10)}`, MessageCircle]].map(([k, label, sub, Icon]) => (
              <div key={k} className="flex items-center gap-3 py-2.5 border-t border-slate-100 first:border-0">
                <Icon className="w-5 h-5 text-[#0b4bd6] shrink-0" /><div className="flex-1 min-w-0"><div className="text-[12.5px] font-semibold text-slate-800">{label}</div><div className="text-[10.5px] text-slate-500 truncate">{sub}</div></div>
                <Toggle on={!!prefs[k]} onChange={(v) => togglePref(k, v)} label={label} />
              </div>
            ))}
            <p className="mt-3 text-[10.5px] text-slate-400">We never share your contact details. You can change this anytime.</p>
          </Panel>

          <Panel title="Quick Links">
            <ul className="divide-y divide-slate-100 text-[12.5px] font-semibold text-slate-700">
              {[[`/colleges/${app.college.slug}`, 'College Profile'], [`/colleges/${app.college.slug}/admission`, 'Admission Process'], ['/scholarships', 'Scholarships'], ['/qna', 'FAQs']].map(([to, label]) => (
                <li key={label}><Link to={to} className="flex items-center justify-between py-2.5 hover:text-[#0b4bd6]">{label}<ExternalLink className="w-3.5 h-3.5 text-slate-400" /></Link></li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </StudentShell>
  );
}
