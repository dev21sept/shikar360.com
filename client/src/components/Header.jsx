import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Heart, MapPin, ChevronDown, Menu, X, User, LogOut, LayoutDashboard, Bell, CheckCheck,
  Search, GitCompare, Phone, FileText,
} from 'lucide-react';
import { LOCATIONS } from '../data/mockData';
import { useAuth } from '../context/AuthContext';
import { getMyNotifications, markNotificationRead, markAllNotificationsRead } from '../services/api';
import Logo from './Logo';
import { BRAND } from '../config/brand';
import { admissionYear } from '../utils/college';

// Main navigation. Items with `children` open a hover/focus dropdown.
const NAV = [
  { label: 'Home', to: '/', exact: true, innerOnly: true },
  {
    label: 'Courses', to: '/courses',
    children: [
      { label: 'All Courses', to: '/courses' },
      { label: 'MBA / PGDM', to: '/colleges?category=MBA' },
      { label: 'B.Tech / Engineering', to: '/colleges?category=B.Tech' },
      { label: 'BBA & BCA', to: '/colleges?category=BBA' },
      { label: 'Medical & Pharmacy', to: '/colleges?category=Pharm' },
    ],
  },
  {
    label: 'Colleges', to: '/colleges', innerDropdown: true,
    children: [
      { label: 'All Colleges', to: '/colleges' },
      { label: 'Private Universities', to: '/colleges?type=Private' },
      { label: 'Deemed Universities', to: '/colleges?type=Deemed' },
      { label: 'College Predictor', to: '/predictor' },
    ],
  },
  {
    label: 'Universities', to: '/colleges', innerDropdown: true,
    children: [
      { label: 'Online Universities', to: '/colleges?mode=Online,Distance' },
      { label: 'Offline (On-Campus) Universities', to: '/colleges?mode=Full%20Time' },
      { label: 'All Universities', to: '/colleges' },
      { label: 'Deemed Universities', to: '/colleges?type=Deemed' },
    ],
  },
  { label: 'Compare', to: '/compare' },
  { label: 'Best Match', to: '/quiz', badge: 'New' },
  {
    label: 'Study Abroad', to: '/study-abroad', innerDropdown: true,
    children: [
      { label: 'Study in UK', to: '/study-abroad/uk' },
      { label: 'Study in USA', to: '/study-abroad/usa' },
      { label: 'Study in Canada', to: '/study-abroad/canada' },
      { label: 'Study in Australia', to: '/study-abroad/australia' },
    ],
  },
  {
    label: 'MBBS Abroad', to: '/mbbs-abroad', innerDropdown: true,
    children: [
      { label: 'MBBS in Russia', to: '/mbbs-abroad' },
      { label: 'MBBS in Uzbekistan', to: '/mbbs-abroad' },
      { label: 'MBBS in Georgia', to: '/mbbs-abroad' },
    ],
  },
  {
    label: 'Distance Education', to: '/courses?type=online', innerOnly: true,
    children: [
      { label: 'Online MBA', to: '/colleges?search=Online%20MBA' },
      { label: 'Online MCA', to: '/colleges?search=Online%20MCA' },
      { label: 'Online BBA / BCA', to: '/colleges?search=Online' },
    ],
  },
  {
    label: 'Resources', to: '#', alignRight: true,
    children: [
      { label: 'College Predictor', to: '/predictor' },
      { label: 'Entrance Exams', to: '/exams' },
      { label: 'Scholarships', to: '/scholarships' },
      { label: 'Q&A Community', to: '/qna' },
      { label: 'Career Compass', to: '/career-compass' },
      { label: 'Mock Tests', to: '/mock-tests' },
      { label: 'Admission News', to: '/articles' },
      { label: 'Board Exams (10th/12th)', to: '/boards' },
    ],
  },
];

function Dropdown({ item, dark }) {
  return (
    <div className="relative group">
      <Link
        to={item.to === '#' ? '#' : item.to}
        onClick={(e) => item.to === '#' && e.preventDefault()}
        className={`flex items-center gap-1 px-3 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors ${
          dark ? 'text-white/90 hover:text-white' : 'text-slate-700 hover:text-[#0b4bd6]'
        }`}
      >
        {item.label}
        <ChevronDown className="w-3.5 h-3.5 opacity-70 group-hover:rotate-180 transition-transform" />
      </Link>
      <div className={`invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-all absolute top-full ${item.alignRight ? 'right-0' : 'left-0'} w-64 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50`}>
        {item.children.map((c) => (
          <Link key={c.label} to={c.to} className="block px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0b4bd6]">
            {c.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function Header({ onOpenAuth, onOpenCounselling, variant = 'inner' }) {
  const isHome = variant === 'home';
  const [selectedCity, setSelectedCity] = useState('Indore');
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [query, setQuery] = useState('');
  const { user, logout, setAuthModalOpen, setCounsellingModalOpen, wishlist = [], compareList = [] } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const openAuth = onOpenAuth || (() => setAuthModalOpen(true));
  const openCounselling = onOpenCounselling || (() => setCounsellingModalOpen(true));

  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname]);

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate('/');
  };

  useEffect(() => {
    if (user) fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const fetchNotifications = async () => {
    const res = await getMyNotifications();
    if (res && res.success) {
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    }
  };

  const handleOpenNotifications = () => {
    setNotifOpen(!notifOpen);
    if (!notifOpen) fetchNotifications();
  };

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      await markNotificationRead(n.id);
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    if (n.link) {
      setNotifOpen(false);
      navigate(n.link);
    }
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
    setUnreadCount(0);
  };

  const submitSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/colleges?search=${encodeURIComponent(q)}` : '/colleges');
  };

  // ---- shared right-hand controls -------------------------------------
  const CityPill = (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowCityDropdown(!showCityDropdown)}
        className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:text-[#0b4bd6] cursor-pointer"
      >
        <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
        <span>{selectedCity}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>
      {showCityDropdown && (
        <div className="absolute right-0 mt-2 w-44 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 max-h-56 overflow-y-auto">
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Select City</div>
          {LOCATIONS.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => { setSelectedCity(city); setShowCityDropdown(false); }}
              className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-blue-50 hover:text-[#0b4bd6] ${
                city === selectedCity ? 'font-bold text-[#0b4bd6] bg-blue-50/60' : 'text-slate-700 font-medium'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const Bell_ = user && (
    <div className="relative">
      <button
        type="button"
        onClick={handleOpenNotifications}
        onBlur={() => setTimeout(() => setNotifOpen(false), 200)}
        className="relative p-2 rounded-xl text-slate-600 hover:text-[#0b4bd6] hover:bg-blue-50 cursor-pointer"
        title="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 inline-flex items-center justify-center text-[9px] font-black text-white bg-rose-500 rounded-full">
            {unreadCount}
          </span>
        )}
      </button>
      {notifOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 max-h-96 overflow-y-auto">
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100">
            <span className="text-xs font-bold text-slate-700">Notifications</span>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllRead} className="flex items-center gap-1 text-[10px] font-bold text-[#0b4bd6] hover:underline">
                <CheckCheck className="w-3 h-3" /> Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-400 px-4 py-6 text-center">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => handleNotificationClick(n)}
                className={`w-full text-left px-4 py-2.5 text-xs hover:bg-blue-50 ${!n.isRead ? 'bg-blue-50/50' : ''}`}
              >
                <div className="flex items-start gap-2">
                  {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-[#0b4bd6] mt-1 shrink-0" />}
                  <div className={n.isRead ? 'ml-3.5' : ''}>
                    <div className="font-bold text-slate-800">{n.title}</div>
                    <div className="text-slate-500 mt-0.5">{n.message}</div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  const AuthControl = user ? (
    <div className="relative">
      <button
        type="button"
        onClick={() => setProfileOpen(!profileOpen)}
        onBlur={() => setTimeout(() => setProfileOpen(false), 200)}
        className="flex items-center gap-2 px-2.5 py-1.5 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
      >
        <span className="w-7 h-7 rounded-full bg-[#0b4bd6] text-white flex items-center justify-center text-[10px] font-black">
          {(user.fullName || 'U').substring(0, 2).toUpperCase()}
        </span>
        <span className="hidden md:inline max-w-[110px] truncate">{user.fullName}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>
      {profileOpen && (
        <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50">
          <div className="px-4 py-2 border-b border-slate-100">
            <div className="text-xs font-bold text-slate-900 truncate">{user.fullName}</div>
            <div className="text-[10px] text-slate-400 capitalize">{String(user.role || '').replace('_', ' ')}</div>
          </div>
          <Link to={`/dashboard/${user.role || 'student'}`} onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0b4bd6]">
            <LayoutDashboard className="w-4 h-4 text-slate-400" /> My Dashboard
          </Link>
          <Link to="/my/applications" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0b4bd6]">
            <FileText className="w-4 h-4 text-slate-400" /> My Applications
          </Link>
          <button type="button" onClick={handleLogout} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      )}
    </div>
  ) : (
    <button
      type="button"
      onClick={openAuth}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-bold transition-colors cursor-pointer ${
        isHome
          ? 'border border-[#0b4bd6] text-[#0b4bd6] hover:bg-blue-50'
          : 'text-slate-800 hover:text-[#0b4bd6]'
      }`}
    >
      <User className={`w-4 h-4 ${isHome ? '' : 'text-slate-500'}`} />
      <span>Login / Register</span>
    </button>
  );

  // ---------------------------------------------------------------- render
  return (
    <header className="sticky top-0 z-50 bg-white shadow-[0_1px_0_rgba(15,23,42,0.06)]">
      {isHome ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[72px] gap-4">
            <Logo />
            <nav className="hidden lg:flex items-center">
              {NAV.filter((n) => !n.innerOnly).map((item) =>
                item.children && ['Resources', 'Universities'].includes(item.label) ? (
                  <Dropdown key={item.label} item={item} />
                ) : (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    className="px-3 py-2 text-[13px] font-semibold text-slate-700 hover:text-[#0b4bd6] transition-colors whitespace-nowrap"
                  >
                    {item.label}
                    {item.badge && <span className="ml-1.5 px-1.5 py-px rounded bg-orange-100 text-[#ea580c] text-[9px] font-extrabold align-middle">{item.badge}</span>}
                  </NavLink>
                )
              )}
            </nav>
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              {CityPill}
              <Link to="/wishlist" className="relative flex items-center gap-1 p-1.5 text-rose-500" title="Your shortlist">
                <Heart className="w-5 h-5" />
                <span className="text-xs font-bold text-slate-600">{wishlist.length}</span>
              </Link>
              {Bell_}
              {AuthControl}
            </div>
            <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="sm:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-xl" aria-label="Toggle navigation menu">
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Announcement strip */}
          <div className="hidden lg:block bg-[#0b1f4f] text-white text-[11.5px]">
            <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between">
              <span><b className="font-semibold">Admissions Open {admissionYear()}-{String(admissionYear() + 1).slice(2)}</b><span className="mx-2 text-white/40">|</span>Apply Now &amp; Get Early Bird Benefits!</span>
              <span className="flex items-center gap-4 text-white/90">
                <a href={BRAND.phoneHref} className="hover:text-white">Helpline: {BRAND.phone}</a>
                <a href={`mailto:${BRAND.supportEmail}`} className="hover:text-white">{BRAND.supportEmail}</a>
              </span>
            </div>
          </div>
          {/* Row 1: logo, search, shortlist, compare, city, login */}
          <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-4 h-[72px]">
              <Logo />
              <form onSubmit={submitSearch} className="hidden md:flex flex-1 max-w-[640px] mx-auto items-stretch h-11 rounded-lg border border-slate-300 bg-white focus-within:border-[#0b4bd6] overflow-hidden">
                <div className="flex items-center pl-3 text-slate-400"><Search className="w-4 h-4" /></div>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search course, college, university or country..."
                  className="flex-1 min-w-0 px-3 text-[13px] text-slate-800 placeholder-slate-400 focus:outline-hidden bg-transparent"
                />
                <span className="hidden lg:flex items-center gap-1 px-3 border-l border-slate-200 text-xs font-semibold text-slate-600">
                  All <ChevronDown className="w-3 h-3" />
                </span>
                <button type="submit" className="px-6 bg-[#f97316] hover:bg-[#ea580c] text-white text-[13px] font-bold cursor-pointer">Search</button>
              </form>
              <div className="hidden sm:flex items-center gap-1 ml-auto shrink-0">
                <Link to="/wishlist" className="flex items-center gap-1.5 px-2.5 py-2 text-[13px] font-semibold text-slate-700 hover:text-[#0b4bd6]">
                  <Heart className="w-[18px] h-[18px]" /> Shortlist
                  <span className="min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full bg-[#0b2a6f] text-white text-[10px] font-bold">{wishlist.length}</span>
                </Link>
                <Link to="/compare" className="flex items-center gap-1.5 px-2.5 py-2 text-[13px] font-semibold text-slate-700 hover:text-[#0b4bd6]">
                  <GitCompare className="w-[18px] h-[18px]" /> Compare
                  <span className="min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full bg-[#0b2a6f] text-white text-[10px] font-bold">{compareList.length}</span>
                </Link>
                {CityPill}
                {Bell_}
                {AuthControl}
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="sm:hidden ml-auto p-2 text-slate-700 hover:bg-slate-100 rounded-xl" aria-label="Toggle navigation menu">
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {/* Row 2: navy navigation bar */}
          <div className="hidden lg:block bg-[#0b2a6f]">
            <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-[44px]">
              <nav className="flex items-center h-full">
                {NAV.map((item) =>
                  item.children && (item.innerDropdown || ['Courses', 'Distance Education', 'Resources'].includes(item.label)) ? (
                    <Dropdown key={item.label} item={item} dark />
                  ) : (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      end={item.exact}
                      className={({ isActive }) =>
                        `relative h-full flex items-center px-3 text-[13px] font-semibold transition-colors ${
                          isActive && item.to === location.pathname ? 'text-white' : 'text-white/90 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {item.label}
                          {item.badge && <span className="ml-1.5 px-1.5 py-px rounded bg-orange-500 text-white text-[9px] font-extrabold">{item.badge}</span>}
                          {isActive && item.to.split('?')[0] === location.pathname && (
                            <span className="absolute left-3 right-3 bottom-0 h-[3px] bg-white rounded-t" />
                          )}
                        </>
                      )}
                    </NavLink>
                  )
                )}
              </nav>
              <button type="button" onClick={openCounselling} className="flex items-center gap-2 px-5 py-2 rounded-md bg-[#f97316] hover:bg-[#ea580c] text-white text-[13px] font-bold cursor-pointer">
                <Phone className="w-4 h-4 fill-current" /> Enquire Now
              </button>
            </div>
          </div>
        </>
      )}

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-100 bg-white px-5 pt-4 pb-6 space-y-3 max-h-[80vh] overflow-y-auto">
          <form onSubmit={submitSearch} className="flex items-stretch h-10 rounded-lg border border-slate-300 overflow-hidden">
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search college, course..." className="flex-1 px-3 text-sm focus:outline-hidden" />
            <button type="submit" className="px-4 bg-[#f97316] text-white text-xs font-bold">Search</button>
          </form>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
            <span className="text-slate-500 font-medium">Location:</span>
            <span className="font-bold text-[#0b4bd6] bg-blue-50 px-2.5 py-1 rounded-full">{selectedCity}</span>
          </div>
          <div className="space-y-1 text-sm font-semibold text-slate-700">
            {[
              ['Courses', '/courses'], ['Colleges', '/colleges'], ['Online Universities', '/colleges?mode=Online,Distance'], ['Offline Universities', '/colleges?mode=Full%20Time'],
              ['Compare Colleges', '/compare'], ['Study Abroad', '/study-abroad'], ['MBBS Abroad', '/mbbs-abroad'],
              ['College Predictor', '/predictor'], ['Entrance Exams', '/exams'], ['Scholarships', '/scholarships'],
              ['Q&A Community', '/qna'], ['Career Compass', '/career-compass'], ['Mock Tests', '/mock-tests'],
              ['Admission News', '/articles'], ['Board Exams (10th/12th)', '/boards'], ['Shortlist', '/wishlist'],
            ].map(([label, to]) => (
              <Link key={label} to={to} className="block py-2 px-3 rounded-lg hover:bg-blue-50 hover:text-[#0b4bd6]">{label}</Link>
            ))}
          </div>
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <button type="button" onClick={() => { setMobileMenuOpen(false); openCounselling(); }} className="w-full py-2.5 bg-[#f97316] text-white rounded-xl font-bold text-sm">Enquire Now</button>
            {user ? (
              <>
                <Link to={`/dashboard/${user.role || 'student'}`} className="block w-full py-2.5 bg-[#0b4bd6] text-white rounded-xl font-bold text-sm text-center">My Dashboard ({user.fullName})</Link>
                <button type="button" onClick={() => { setMobileMenuOpen(false); handleLogout(); }} className="w-full py-2.5 bg-rose-50 text-rose-600 rounded-xl font-bold text-sm">Logout</button>
              </>
            ) : (
              <button type="button" onClick={() => { setMobileMenuOpen(false); openAuth(); }} className="w-full py-2.5 bg-[#0b4bd6] text-white rounded-xl font-bold text-sm">Login / Register</button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
