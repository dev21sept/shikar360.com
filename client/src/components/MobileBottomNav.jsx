import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Search, Heart, GitCompare, FileText, Headset, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BRAND } from '../config/brand';

// Bottom tab bar for phones (the "mobile student journey"). Hidden on desktop and on admin dashboards.
export default function MobileBottomNav() {
  const { user, wishlist, compareList, setAuthModalOpen } = useAuth();
  const { pathname } = useLocation();
  if (pathname.startsWith('/dashboard')) return null;

  const tab = ({ isActive }) => `relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold ${isActive ? 'text-[#0b3fbf]' : 'text-slate-500'}`;
  const badge = (n) => (n > 0 ? <span className="absolute top-0.5 left-1/2 ml-2 min-w-4 h-4 px-1 rounded-full bg-[#0b2a6f] text-white text-[9px] font-bold flex items-center justify-center">{n}</span> : null);

  return (
    <nav aria-label="Primary" className="lg:hidden fixed bottom-0 inset-x-0 z-[55] h-[56px] bg-white border-t border-slate-200 flex shadow-[0_-4px_16px_rgba(15,23,42,0.08)] print:hidden">
      <NavLink to="/" end className={tab}><Home className="w-5 h-5" />Home</NavLink>
      <NavLink to="/colleges" className={tab}><Search className="w-5 h-5" />Search</NavLink>
      <NavLink to="/wishlist" className={tab}><Heart className="w-5 h-5" />Shortlist{badge(wishlist.length)}</NavLink>
      <NavLink to="/compare" className={tab}><GitCompare className="w-5 h-5" />Compare{badge(compareList.length)}</NavLink>
      <NavLink to="/my/applications" className={tab}><FileText className="w-5 h-5" />Applications</NavLink>
      <a href={BRAND.phoneHref} className="flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold text-slate-500"><Headset className="w-5 h-5" />Counsellor</a>
      {user
        ? <NavLink to={`/dashboard/${user.role || 'student'}`} className={tab}><User className="w-5 h-5" />Profile</NavLink>
        : <button type="button" onClick={() => setAuthModalOpen(true)} className="flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold text-slate-500 cursor-pointer"><User className="w-5 h-5" />Login</button>}
    </nav>
  );
}
