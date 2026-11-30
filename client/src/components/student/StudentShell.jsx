import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FileText, Heart, GitCompare, Bell, Wallet, Sparkles, LifeBuoy, LogOut, Copy, Check, MessageCircle, Phone, Lock,
} from 'lucide-react';
import Header from '../Header';
import Footer from '../Footer';
import WhatsAppTab from '../WhatsAppTab';
import AuthModal from '../AuthModal';
import CounsellingModal from '../CounsellingModal';
import { useAuth } from '../../context/AuthContext';
import { BRAND, whatsappLink } from '../../config/brand';

function CopyId({ value }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked */ } }}
      title="Copy" className="text-slate-400 hover:text-[#0b4bd6] cursor-pointer"
    >
      {done ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

// Layout for the signed-in student area (sidebar + content). Renders a login prompt when signed out.
export default function StudentShell({ children, applicationNumber, active }) {
  const { user, loading, logout, wishlist, compareList, setAuthModalOpen, setCounsellingModalOpen } = useAuth();
  const navigate = useNavigate();

  const items = [
    { to: '/dashboard/student', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/my/applications', label: 'My Applications', icon: FileText },
    { to: '/wishlist', label: 'My Shortlist', icon: Heart, count: wishlist.length },
    { to: '/compare', label: 'My Comparisons', icon: GitCompare, count: compareList.length },
    { to: '/my/notifications', label: 'Notifications', icon: Bell },
    { to: '/my/payments', label: 'Payments', icon: Wallet },
    { to: '/recommendations', label: 'Recommended for You', icon: Sparkles, badge: 'New' },
  ];

  let body;
  if (loading) {
    body = <div className="py-24 text-center text-sm text-slate-400">Loading...</div>;
  } else if (!user) {
    body = (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center mt-10">
        <span className="w-12 h-12 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center mx-auto"><Lock className="w-6 h-6" /></span>
        <h2 className="mt-3 text-lg font-extrabold text-[#0b1f4f]">Please log in to continue</h2>
        <p className="text-sm text-slate-500 mt-1">Log in with your mobile number to see your applications, payments and updates.</p>
        <button type="button" onClick={() => setAuthModalOpen(true)} className="mt-5 px-6 py-2.5 rounded-lg bg-[#0b4bd6] hover:bg-[#0a3fb4] text-white text-sm font-bold cursor-pointer">Login / Register</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />
      <div className="max-w-[1500px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-[235px_minmax(0,1fr)] gap-5 items-start">
          {/* On phones the bottom tab bar replaces this sidebar */}
          <aside className="hidden lg:block space-y-3 lg:sticky lg:top-[170px] print:hidden">
            {user && (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-3">
                  <span className="w-12 h-12 rounded-full bg-[#0b2a6f] text-white flex items-center justify-center font-extrabold shrink-0">
                    {(user.fullName || 'U').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                  </span>
                  <div className="leading-tight min-w-0">
                    <div className="text-[14px] font-extrabold text-[#0b1f4f] truncate">{user.fullName}</div>
                    <Link to="/dashboard/student" className="text-[11.5px] font-semibold text-[#0b4bd6] hover:underline">View Profile</Link>
                  </div>
                </div>
                {applicationNumber && (
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <div className="text-[10.5px] text-slate-500">Application ID</div>
                    <div className="flex items-center justify-between gap-2"><span className="text-[13px] font-extrabold text-[#0b1f4f] break-all">{applicationNumber}</span><CopyId value={applicationNumber} /></div>
                  </div>
                )}
              </div>
            )}

            <nav className="bg-white rounded-xl border border-slate-200 p-2">
              {items.map(({ to, label, icon: Icon, count, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/dashboard/student'}
                  className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors ${
                    (active ? active === to : isActive) ? 'bg-[#0b2a6f] text-white' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="flex-1">{label}</span>
                  {count > 0 && <span className="min-w-5 h-5 px-1.5 rounded-full bg-blue-50 text-[#0b4bd6] text-[10.5px] font-bold flex items-center justify-center">{count}</span>}
                  {badge && <span className="px-1.5 py-px rounded bg-emerald-100 text-emerald-700 text-[9px] font-extrabold">{badge}</span>}
                </NavLink>
              ))}
              <div className="my-2 border-t border-slate-100" />
              <a href={whatsappLink('Hi Shikhar360, I need help with my application.')} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-semibold text-slate-700 hover:bg-slate-50"><LifeBuoy className="w-[18px] h-[18px]" /> Help &amp; Support</a>
              {user && <button type="button" onClick={() => { logout(); navigate('/'); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"><LogOut className="w-[18px] h-[18px]" /> Logout</button>}
            </nav>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-[13px] font-extrabold text-[#0b1f4f]">Need Help?</h3>
              <p className="text-[11.5px] text-slate-500 mt-0.5 mb-2">Talk to our admission experts</p>
              <a href={BRAND.phoneHref} className="flex items-center gap-2 text-[14px] font-extrabold text-[#0b1f4f]"><Phone className="w-4 h-4 text-[#0b4bd6]" />{BRAND.phone}</a>
              <p className="text-[10.5px] text-slate-500 ml-6">Mon - Sat (10 AM - 6 PM)</p>
              <a href={whatsappLink('Hi Shikhar360, I need help with my application.')} target="_blank" rel="noreferrer" className="mt-3 flex items-center justify-center gap-2 py-2 rounded-md border border-[#17a34a] text-[#17a34a] text-[12px] font-bold hover:bg-emerald-50"><MessageCircle className="w-4 h-4" /> Chat on WhatsApp</a>
              <button type="button" onClick={() => setCounsellingModalOpen(true)} className="mt-2 w-full py-2 rounded-md border border-slate-300 text-[12px] font-bold text-slate-700 hover:border-[#0b4bd6] cursor-pointer">Talk to Counsellor</button>
            </div>
          </aside>

          <main className="min-w-0">{body || children}</main>
        </div>
      </div>
      <Footer />
      <AuthModal stayOnPage />
      <CounsellingModal />
    </div>
  );
}
