import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Mail, MessageCircle, Smartphone, CheckCheck } from 'lucide-react';
import StudentShell from '../components/student/StudentShell';
import { Panel } from '../components/student/parts';
import { useAuth } from '../context/AuthContext';
import {
  getNotificationsByChannel, markNotificationRead, markAllNotificationsRead, getNotificationPrefs, saveNotificationPrefs,
} from '../services/api';
import { fmtDateTime } from '../utils/admission';

const CHANNELS = [
  { id: 'all', label: 'All', icon: Bell, tone: 'text-slate-600 bg-slate-100' },
  { id: 'app', label: 'In-app', icon: Bell, tone: 'text-[#0b4bd6] bg-blue-50' },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, tone: 'text-emerald-600 bg-emerald-50' },
  { id: 'email', label: 'Email', icon: Mail, tone: 'text-[#0b4bd6] bg-blue-50' },
  { id: 'sms', label: 'SMS', icon: Smartphone, tone: 'text-violet-600 bg-violet-50' },
];
const meta = (c) => CHANNELS.find((x) => x.id === c) || CHANNELS[1];

export default function NotificationsPage() {
  const { user } = useAuth();
  const [channel, setChannel] = useState('all');
  const [items, setItems] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [contact, setContact] = useState({});

  const load = useCallback(async (ch) => {
    const res = await getNotificationsByChannel(ch, 100);
    setItems(res?.notifications || []);
  }, []);

  useEffect(() => {
    if (!user) return;
    getNotificationPrefs().then((r) => { if (r?.success) { setPrefs(r.preferences); setContact(r.contact || {}); } });
  }, [user]);
  useEffect(() => { if (user) load(channel); }, [user, channel, load]);

  const toggle = async (key, value) => {
    const before = prefs;
    setPrefs({ ...prefs, [key]: value });
    const res = await saveNotificationPrefs({ [key]: value });
    if (!res?.success) setPrefs(before);
  };

  const open = async (n) => {
    if (!n.isRead) {
      await markNotificationRead(n.id);
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    }
  };

  return (
    <StudentShell active="/my/notifications">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div><h1 className="text-[24px] font-extrabold text-[#0b1f4f]">Notifications &amp; Updates</h1><p className="text-[13px] text-slate-500">Application, document and payment updates — in-app, WhatsApp, email and SMS</p></div>
        <button type="button" onClick={async () => { await markAllNotificationsRead(); load(channel); }} className="flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-[12px] font-semibold text-slate-700 hover:border-[#0b4bd6] cursor-pointer"><CheckCheck className="w-4 h-4" /> Mark all as read</button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <button key={c.id} type="button" onClick={() => setChannel(c.id)} className={`px-4 py-1.5 rounded-md border text-[12px] font-semibold cursor-pointer ${channel === c.id ? 'bg-[#e6efff] text-[#0b4bd6] border-[#c9dbff]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#0b4bd6]'}`}>{c.label}</button>
            ))}
          </div>

          {items === null && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />)}</div>}
          {items && items.length === 0 && <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-sm text-slate-500">No notifications here yet.</div>}
          {(items || []).map((n) => {
            const m = meta(n.channel);
            const body = (
              <div className={`flex gap-3 rounded-xl border p-4 ${n.isRead ? 'bg-white border-slate-200' : 'bg-emerald-50/40 border-emerald-200'}`}>
                <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${m.tone}`}><m.icon className="w-5 h-5" /></span>
                <div className="min-w-0 flex-1"><div className="flex justify-between gap-3"><span className="text-[13px] font-bold text-slate-900">{n.title}</span><span className="text-[10.5px] text-slate-400 shrink-0">{fmtDateTime(n.createdAt)}</span></div>
                  <p className="text-[12px] text-slate-600 mt-0.5">{n.message}</p>
                  <span className="mt-1.5 inline-block text-[10px] font-bold uppercase tracking-wide text-slate-400">{m.label}</span></div>
                {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#0b4bd6] mt-2 shrink-0" aria-label="Unread" />}
              </div>
            );
            return n.link ? <Link key={n.id} to={n.link} onClick={() => open(n)} className="block">{body}</Link> : <div key={n.id} onClick={() => open(n)}>{body}</div>;
          })}
        </div>

        <aside className="space-y-4">
          <Panel title="Update Preferences">
            <p className="text-[11.5px] text-slate-500 mb-3">Choose where you want application updates.</p>
            {prefs && [['whatsapp', 'WhatsApp Updates', contact.phone && `+91 ${String(contact.phone).slice(-10)}`, MessageCircle], ['email', 'Email Updates', contact.email, Mail], ['sms', 'SMS Updates', contact.phone && `+91 ${String(contact.phone).slice(-10)}`, Smartphone]].map(([k, label, sub, Icon]) => (
              <div key={k} className="flex items-center gap-3 py-2.5 border-t border-slate-100 first:border-0">
                <Icon className="w-5 h-5 text-[#0b4bd6] shrink-0" /><div className="flex-1 min-w-0"><div className="text-[12.5px] font-semibold text-slate-800">{label}</div><div className="text-[10.5px] text-slate-500 truncate">{sub}</div></div>
                <button type="button" role="switch" aria-checked={!!prefs[k]} aria-label={label} onClick={() => toggle(k, !prefs[k])} className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${prefs[k] ? 'bg-[#0b4bd6]' : 'bg-slate-300'}`}><span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${prefs[k] ? 'left-[22px]' : 'left-0.5'}`} /></button>
              </div>
            ))}
            <p className="mt-3 text-[10.5px] text-slate-400">WhatsApp / SMS / email entries show what is sent to you for each update.</p>
          </Panel>
        </aside>
      </div>
    </StudentShell>
  );
}
