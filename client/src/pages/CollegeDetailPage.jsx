import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, Link, Navigate, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import CounsellingModal from '../components/CounsellingModal';
import AuthModal from '../components/AuthModal';
import CityModal from '../components/CityModal';
import RichText from '../components/RichText';
import { CollegeLogo } from '../components/TopColleges';
import EnquiryModal from '../components/EnquiryModal';
import MatchRing, { MatchChip } from '../components/MatchRing';
import { CollegeActionBar } from '../components/StickyActionBar';
import { computeMatch, hasPreferences } from '../utils/matchScore';
import {
  MapPin, Star, CheckCircle2, Heart, ChevronRight, ChevronLeft, X, ExternalLink, Download, Camera,
  BadgeCheck, MessageCircle, Lock, Check, FileText, Wallet, ListChecks, Award, ChevronDown,
} from 'lucide-react';
import { getCollegeBySlug, getColleges, submitReview, submitLead } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BRAND, whatsappLink } from '../config/brand';
import {
  COLLEGE_TABS, PRIMARY_TAB_COUNT, admissionYear, formatFeeShort, formatINR, formatLPA, formatUpdateDate,
  safeHref, approvalLabels,
} from '../utils/college';

function timeAgo(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days < 1) return 'today';
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months} month${months > 1 ? 's' : ''} ago` : `${Math.floor(months / 12)}+ years ago`;
}

function Card({ children, className = '' }) {
  return <div className={`bg-white rounded-xl border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.04)] ${className}`}>{children}</div>;
}

function SectionTitle({ children, action }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-[17px] font-extrabold text-[#0b1f4f]">{children}</h2>
      {action}
    </div>
  );
}

function EmptySection({ label }) {
  return (
    <Card className="p-8 text-center">
      <p className="text-sm text-slate-500">{label} information will be updated soon.</p>
    </Card>
  );
}

function Stars({ value, size = 'w-4 h-4' }) {
  return (
    <span className="inline-flex text-amber-400">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`${size} ${n <= Math.round(value) ? 'fill-amber-400' : 'text-slate-200'}`} />)}
    </span>
  );
}

function LatestUpdates({ college, expandedByDefault = false }) {
  const [expanded, setExpanded] = useState(expandedByDefault);
  const updates = Array.isArray(college.latestUpdates) ? college.latestUpdates : [];
  if (!updates.length) return null;
  const shown = expanded ? updates : updates.slice(0, 3);

  return (
    <div className="bg-[#fdf6ef] px-6 py-5 border-b border-slate-100">
      <h2 className="text-base font-bold text-slate-900 border-l-4 border-[#f97316] -ml-6 pl-5 mb-3">
        {college.shortName || college.name} Latest Updates and News
      </h2>
      <ul className="space-y-2 text-[14px] text-slate-700 leading-relaxed">
        {shown.map((u, i) => {
          const href = safeHref(u.link);
          return (
            <li key={i}>
              <span className="font-semibold text-[#d93025]">{formatUpdateDate(u.date)}</span> {u.text}
              {href && <> <a href={href} target={href.startsWith('/') ? undefined : '_blank'} rel="noreferrer" className="text-[#0b4bd6] hover:underline">Read More</a></>}
            </li>
          );
        })}
      </ul>
      {updates.length > 3 && (
        <div className="text-right mt-2">
          <button type="button" onClick={() => setExpanded((v) => !v)} className="text-[14px] text-[#0b4bd6] hover:underline cursor-pointer">
            {expanded ? 'Read Less' : 'Read More'}
          </button>
        </div>
      )}
    </div>
  );
}

// "2 Years" -> "(4 Semesters)"
function semesters(duration) {
  const m = String(duration || '').match(/(\d+(\.\d+)?)\s*year/i);
  return m ? `(${Math.round(Number(m[1]) * 2)} Semesters)` : '';
}

// Placement bar chart with always-visible value labels.
function TrendChart({ trend }) {
  const max = Math.max(...trend.map((t) => t.avg), 1);
  const top = Math.ceil(max / 2) * 2;
  const ticks = [0, 1, 2, 3, 4].map((i) => (top / 4) * i);
  return (
    <div>
      <div className="relative h-[150px] pl-6">
        {ticks.map((t) => (
          <div key={t} className="absolute left-0 right-0 flex items-center" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="w-5 text-[9px] text-slate-400 text-right pr-1">{Number.isInteger(t) ? t : t.toFixed(1)}</span>
            <span className="flex-1 border-t border-slate-100" />
          </div>
        ))}
        <div className="absolute inset-0 left-6 flex items-end justify-around px-3">
          {trend.map((t) => (
            <div key={t.year} className="flex flex-col items-center justify-end h-full w-12">
              <span className="text-[10px] font-bold text-slate-700 mb-0.5">{Number(t.avg).toFixed(2)}</span>
              <div className="w-9 rounded-t bg-gradient-to-t from-[#0b3fbf] to-[#2563eb]" style={{ height: `${(t.avg / top) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-around pl-6 px-3 mt-1">
        {trend.map((t) => <span key={t.year} className="w-12 text-center text-[10px] font-semibold text-slate-500">{t.year}</span>)}
      </div>
    </div>
  );
}

function PlacementsCard({ college, shortName, to, compact = false }) {
  const stats = college.placementStats || {};
  const highest = stats.highest ?? college.highestPackage;
  const average = stats.average ?? college.averagePackage;
  const trend = Array.isArray(stats.trend) ? stats.trend : [];
  const recruiters = Array.isArray(college.recruiters) ? college.recruiters : [];
  const hasAny = highest || average || trend.length || recruiters.length;

  return (
    <Card className="p-5">
      <SectionTitle>Placements at {shortName}</SectionTitle>
      {!hasAny ? (
        <p className="text-sm text-slate-500">Placement information will be updated soon.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 border-b border-slate-100">
            <div><div className="text-[18px] font-extrabold text-[#0b1f4f]">{formatLPA(highest) || '—'}</div><div className="text-[11px] text-slate-500">Highest Package</div></div>
            <div><div className="text-[18px] font-extrabold text-[#0b1f4f]">{formatLPA(average) || '—'}</div><div className="text-[11px] text-slate-500">Average Package</div></div>
            <div><div className="text-[18px] font-extrabold text-emerald-600">{stats.rate != null ? `${stats.rate}%` : '—'}</div><div className="text-[11px] text-slate-500">Placement Rate</div></div>
            <div><div className="text-[18px] font-extrabold text-[#0b1f4f]">{stats.recruitersCount ? `${stats.recruitersCount}+` : recruiters.length ? `${recruiters.length}+` : '—'}</div><div className="text-[11px] text-slate-500">Top Recruiters</div></div>
          </div>
          <div className={`grid gap-5 mt-4 ${compact ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
            {trend.length > 0 && (
              <div>
                <h4 className="text-[12px] font-bold text-slate-800 mb-2">Average Package (LPA) - Year Wise</h4>
                <TrendChart trend={trend} />
              </div>
            )}
            {recruiters.length > 0 && (
              <div>
                <h4 className="text-[12px] font-bold text-slate-800 mb-2">Top Recruiters</h4>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {recruiters.slice(0, 12).map((r) => (
                    <div key={r} className="h-10 rounded-md border border-slate-200 flex items-center justify-center px-1 text-[11px] font-extrabold text-slate-700 text-center leading-tight">{r}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
          {to && <div className="text-center mt-3"><Link to={to} className="text-[12px] font-semibold text-[#0b4bd6] hover:underline">View Placement Report</Link></div>}
        </>
      )}
    </Card>
  );
}

function RatingSummary({ college, reviews, reviewsHref }) {
  const rating = Number(college.rating || 0);
  const total = reviews.length;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: reviews.filter((r) => Math.round(r.rating) === n).length }));
  return (
    <Card className="p-5">
      <SectionTitle>Student Reviews Summary</SectionTitle>
      <div className="flex items-center gap-3">
        <span className="text-[30px] font-extrabold text-[#0b1f4f] leading-none">{rating.toFixed(1)}<span className="text-base text-slate-500">/5</span></span>
        <div>
          <Stars value={rating} />
          <div className="text-[11px] text-slate-500">({(college.reviewCount || 0).toLocaleString('en-IN')} Reviews)</div>
        </div>
      </div>
      {total === 0 && <p className="mt-4 text-[12px] text-slate-500">No written reviews yet. Be the first to share your experience.</p>}
      <div className={`mt-4 space-y-2 ${total === 0 ? 'hidden' : ''}`}>
        {dist.map(({ n, count }) => (
          <div key={n} className="flex items-center gap-2 text-[11.5px] text-slate-700">
            <span className="w-14 shrink-0">{n} Star{n > 1 ? 's' : ''}</span>
            <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: total ? `${(count / total) * 100}%` : '0%' }} />
            </div>
            <span className="w-6 text-right font-semibold">{count}</span>
          </div>
        ))}
      </div>
      <div className="text-right mt-3"><Link to={reviewsHref} className="text-[12px] font-semibold text-[#0b4bd6] hover:underline">View All Reviews</Link></div>
    </Card>
  );
}

function ReviewCards({ reviews, college, reviewsHref }) {
  const ref = useRef(null);
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * 340, behavior: 'smooth' });
  if (!reviews.length) return null;
  return (
    <Card className="p-5">
      <SectionTitle action={<Link to={reviewsHref} className="text-[12px] font-semibold text-[#0b4bd6] hover:underline">View All Reviews</Link>}>
        Student Reviews ({(college.reviewCount || reviews.length).toLocaleString('en-IN')})
      </SectionTitle>
      <div className="relative">
        <button type="button" onClick={() => scroll(-1)} aria-label="Previous" className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-slate-200 shadow items-center justify-center text-slate-500 hover:text-[#0b4bd6] cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
        <div ref={ref} className="flex gap-3 overflow-x-auto hide-scrollbar scroll-smooth">
          {reviews.map((r) => (
            <div key={r.id} className="w-[270px] shrink-0 rounded-lg border border-slate-200 p-3.5">
              <div className="flex items-center gap-2.5">
                {r.avatarUrl
                  ? <img src={r.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
                  : <span className="w-9 h-9 rounded-full bg-blue-100 text-[#0b4bd6] font-bold text-sm flex items-center justify-center">{(r.studentName || '?').slice(0, 1)}</span>}
                <div className="leading-tight min-w-0">
                  <div className="text-[12.5px] font-bold text-slate-900 truncate">{r.studentName}</div>
                  <div className="text-[10.5px] text-slate-500 truncate">{r.courseName || 'Student'}</div>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1.5"><Stars value={r.rating} size="w-3.5 h-3.5" /><span className="text-[11px] font-bold text-slate-700">{Number(r.rating).toFixed(1)}</span></div>
              {r.title && <p className="mt-1.5 text-[12px] font-bold text-slate-800 line-clamp-1">{r.title}</p>}
              <p className="mt-1 text-[12px] text-slate-600 leading-relaxed line-clamp-4">{r.content}</p>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => scroll(1)} aria-label="Next" className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-slate-200 shadow items-center justify-center text-slate-500 hover:text-[#0b4bd6] cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
      </div>
    </Card>
  );
}

function CoursesFeesTable({ college, tabHref, onEnquire, limit = 4 }) {
  const offerings = college.collegeCourses || [];
  const names = useMemo(
    () => [...new Set((college.collegeCourses || []).map((o) => o.course?.name).filter(Boolean))].slice(0, 8),
    [college.collegeCourses]
  );
  const [chip, setChip] = useState('All');
  if (!offerings.length) return null;
  const filtered = chip === 'All' ? offerings : offerings.filter((o) => o.course?.name === chip);
  const shown = filtered.slice(0, limit);

  return (
    <Card className="p-5">
      <SectionTitle>Courses &amp; Fees</SectionTitle>
      <div className="flex flex-wrap gap-2 mb-3">
        {['All', ...names].map((n) => (
          <button key={n} type="button" onClick={() => setChip(n)}
            className={`px-4 py-1.5 rounded-md text-[12px] font-semibold border cursor-pointer transition-colors ${chip === n ? 'bg-[#0b3fbf] text-white border-[#0b3fbf]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#0b4bd6]'}`}>
            {n}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[720px] text-left text-[12px]">
          <thead className="bg-slate-50 text-[11px] font-bold text-slate-700">
            <tr>
              <th className="px-3 py-2.5">Course</th><th className="px-3 py-2.5">Duration</th><th className="px-3 py-2.5">Eligibility</th>
              <th className="px-3 py-2.5">Total Fees</th><th className="px-3 py-2.5">EMI Options</th><th className="px-3 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {shown.map((o) => {
              const total = Number(o.totalFee) || 0;
              return (
                <tr key={o.id} className="align-top">
                  <td className="px-3 py-3"><div className="font-bold text-slate-900">{o.course?.name}</div><div className="text-[10.5px] text-slate-500 mt-0.5">{o.course?.level || ''} • {o.mode}</div></td>
                  <td className="px-3 py-3"><div className="font-semibold">{o.duration}</div><div className="text-[10.5px] text-slate-500">{semesters(o.duration)}</div></td>
                  <td className="px-3 py-3 max-w-[200px]">{o.eligibility || o.course?.eligibility || '—'}</td>
                  <td className="px-3 py-3">
                    <div className="font-extrabold text-slate-900">{formatINR(total) || '—'}</div>
                    {total > 0 && <div className="text-[10.5px] text-slate-500">(Total Program Fee)</div>}
                    <Link to={tabHref('courses')} className="text-[10.5px] font-semibold text-[#0b4bd6] hover:underline">Fee Details</Link>
                  </td>
                  <td className="px-3 py-3">{total > 0 ? <><div className="font-bold text-slate-900">₹{Math.round(total / 24).toLocaleString('en-IN')} /month*</div><div className="text-[10.5px] text-slate-500">for 24 months</div></> : '—'}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <Link to={tabHref('courses')} className="px-3 py-1.5 rounded bg-[#0b3fbf] hover:bg-[#0a3498] text-white text-[11px] font-semibold whitespace-nowrap">View Details</Link>
                      <button type="button" onClick={onEnquire} className="px-3 py-1.5 rounded border border-[#f97316] text-[#f97316] hover:bg-orange-50 text-[11px] font-semibold cursor-pointer">Enquire</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[10.5px] text-slate-400">*Approximate monthly instalment (total fee ÷ 24). Final EMI depends on the financing partner.</p>
      {offerings.length > limit && (
        <Link to={tabHref('courses')} className="mt-3 block mx-auto w-fit px-8 py-2 border border-[#0b4bd6] text-[#0b4bd6] rounded-md text-[12px] font-semibold hover:bg-blue-50">
          View All Courses ({offerings.length})
        </Link>
      )}
    </Card>
  );
}

function SimilarColleges({ college }) {
  const [list, setList] = useState([]);
  useEffect(() => {
    let alive = true;
    getColleges({ state: college.state, limit: 6, sortBy: 'rating' }).then(async (res) => {
      let items = (res?.colleges || []).filter((c) => c.id !== college.id);
      if (items.length < 3) {
        const more = await getColleges({ limit: 6, sortBy: 'rating' });
        items = [...items, ...(more?.colleges || []).filter((c) => c.id !== college.id && !items.some((i) => i.id === c.id))];
      }
      if (alive) setList(items.slice(0, 3));
    });
    return () => { alive = false; };
  }, [college.id, college.state]);

  if (!list.length) return null;
  return (
    <Card className="p-5 h-full">
      <SectionTitle action={<Link to="/colleges" className="text-[12px] font-semibold text-[#0b4bd6] hover:underline">View All</Link>}>You May Also Like</SectionTitle>
      <div className="space-y-3">
        {list.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5">
            <CollegeLogo college={c} size={40} className="border border-slate-100" />
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-bold text-slate-900 truncate">{c.name}</div>
              <div className="text-[10.5px] text-slate-500 truncate">{[c.city, c.state].filter(Boolean).join(', ')}</div>
              <div className="flex items-center gap-1 text-[11px] text-slate-700"><Star className="w-3 h-3 fill-amber-400 text-amber-400" /><b>{Number(c.rating || 0).toFixed(1)}/5</b><span className="text-slate-400">({c.reviewCount || 0})</span></div>
            </div>
            <Link to={`/colleges/${c.slug}`} className="text-[11px] font-semibold text-[#0b4bd6] hover:underline whitespace-nowrap">View Details</Link>
          </div>
        ))}
      </div>
    </Card>
  );
}

function CampusLocation({ college }) {
  const query = [college.address, college.name, college.city, college.state].filter(Boolean).join(', ');
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  return (
    <Card className="p-5 h-full">
      <SectionTitle>Campus Location</SectionTitle>
      <div className="flex gap-3">
        <MapPin className="w-5 h-5 text-[#0b4bd6] shrink-0 mt-0.5" />
        <div className="text-[12.5px] text-slate-700 leading-relaxed">
          <div className="font-bold text-slate-900">{college.name}</div>
          <div>{college.address || [college.city, college.state].filter(Boolean).join(', ')}</div>
        </div>
      </div>
      <div className="mt-3 rounded-lg overflow-hidden border border-slate-200 h-[150px] bg-slate-100">
        <iframe title="Campus map" loading="lazy" className="w-full h-full border-0" referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`} />
      </div>
      <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-3 block text-center py-2 border border-[#0b4bd6] text-[#0b4bd6] rounded-md text-[12px] font-semibold hover:bg-blue-50">View on Map</a>
    </Card>
  );
}

function EnquireForm({ college, courseOptions }) {
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', course: '' });
  const [status, setStatus] = useState({ sending: false, done: false, error: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const input = 'w-full px-3 py-2.5 border border-slate-200 rounded-md text-[12px] placeholder-slate-400 focus:outline-hidden focus:border-[#0b4bd6] bg-white';

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{10}$/.test(form.phone)) { setStatus({ sending: false, done: false, error: 'Enter a valid 10-digit mobile number' }); return; }
    setStatus({ sending: true, done: false, error: '' });
    const res = await submitLead({
      fullName: form.fullName, phone: form.phone, email: form.email, preferredCollegeId: college.id,
      source: `College Page: ${college.name}`, notes: `Interested in: ${form.course || 'General enquiry'}`,
    });
    setStatus(res?.success ? { sending: false, done: true, error: '' } : { sending: false, done: false, error: res?.message || 'Could not submit. Please try again.' });
  };

  return (
    <Card className="p-4">
      <h3 className="text-[15px] font-extrabold text-[#0b1f4f]">Enquire Now</h3>
      <p className="text-[11.5px] text-slate-500 mt-1 mb-3">Fill the form and our experts will call you back.</p>
      {status.done ? (
        <div className="py-6 text-center"><Check className="w-9 h-9 mx-auto text-emerald-500" /><p className="mt-2 text-[13px] font-bold text-slate-900">Enquiry submitted!</p><p className="text-[11.5px] text-slate-500">A counsellor will call you shortly.</p></div>
      ) : (
        <form onSubmit={submit} className="space-y-2.5">
          <input required value={form.fullName} onChange={set('fullName')} placeholder="Full Name" className={input} />
          <input required inputMode="numeric" maxLength={10} value={form.phone} onChange={set('phone')} placeholder="Mobile Number" className={input} />
          <input type="email" value={form.email} onChange={set('email')} placeholder="Email ID" className={input} />
          <select value={form.course} onChange={set('course')} className={input}>
            <option value="">Select Course</option>
            {courseOptions.map((n) => <option key={n}>{n}</option>)}
          </select>
          {status.error && <p className="text-[11px] font-semibold text-rose-600">{status.error}</p>}
          <button type="submit" disabled={status.sending} className="w-full py-2.5 rounded-md bg-[#0b2a6f] hover:bg-[#0a2259] disabled:opacity-60 text-white text-[12.5px] font-bold cursor-pointer">
            {status.sending ? 'Submitting...' : 'Submit Enquiry'}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-[10.5px] text-slate-500"><Lock className="w-3 h-3" /> 100% Secure &amp; Privacy Protected</p>
        </form>
      )}
    </Card>
  );
}

const CollegeDetailPage = () => {
  const { slug, tab = 'info' } = useParams();
  const [college, setCollege] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const tabBarRef = useRef(null);

  const { wishlist, toggleWishlist, addToCompare, compareList, setCounsellingModalOpen, user, setAuthModalOpen, preferences } = useAuth();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const navigate = useNavigate();

  const [reviewForm, setReviewForm] = useState({ courseName: '', rating: 5, title: '', content: '' });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const fetchCollege = async () => {
    const res = await getCollegeBySlug(slug);
    setCollege(res && res.success && res.college ? res.college : null);
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    fetchCollege();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    if (college) document.title = `${college.shortName || college.name}: Admission ${admissionYear()}, Fees, Courses, Placement | ${BRAND.name}`;
  }, [college]);

  // On tab change keep the tab bar in view instead of jumping to the page top.
  useEffect(() => {
    setMoreOpen(false);
    const el = tabBarRef.current;
    if (el && window.scrollY > el.offsetTop) window.scrollTo({ top: el.offsetTop - 120, behavior: 'smooth' });
  }, [tab]);

  // Applying happens in the multi-step admission form (login is handled on that page).
  const handleOpenApply = (courseId = '') => {
    navigate(`/colleges/${slug}/apply${courseId ? `?course=${courseId}` : ''}`);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) { setAuthModalOpen(true); return; }
    if (!reviewForm.content.trim()) return;
    setReviewSubmitting(true);
    const res = await submitReview({ collegeId: college.id, ...reviewForm });
    setReviewSubmitting(false);
    if (res.success) {
      setReviewSuccess(true);
      setReviewForm({ courseName: '', rating: 5, title: '', content: '' });
      fetchCollege();
      setTimeout(() => setReviewSuccess(false), 3000);
    } else {
      alert(res.message || 'Failed to submit review');
    }
  };

  const handleBrochure = () => {
    const href = safeHref(college.brochureUrl);
    if (href) window.open(href, '_blank', 'noopener');
    else setCounsellingModalOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400">Loading institution details...</div>
        <Footer />
      </div>
    );
  }

  if (!college) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <h2 className="text-xl font-bold text-slate-800 mb-2">College Not Found</h2>
          <p className="text-xs text-slate-500 mb-4">The institution you are looking for does not exist or has been moved.</p>
          <Link to="/colleges" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold">Browse All Colleges</Link>
        </div>
        <Footer />
      </div>
    );
  }

  const activeTab = COLLEGE_TABS.find((t) => t.id === tab);
  if (!activeTab) return <Navigate to={`/colleges/${slug}`} replace />;

  const sections = college.sections && typeof college.sections === 'object' ? college.sections : {};
  const reviews = college.collegeReviews || [];
  const gallery = (Array.isArray(college.galleryImages) ? college.galleryImages : []).map(safeHref).filter(Boolean);
  const heroImage = safeHref(college.bannerUrl) || gallery[0] || null;
  const thumbs = gallery.slice(0, 5);
  const isWishlisted = wishlist.some((c) => c.id === college.id);
  const isCompared = compareList.some((c) => c.id === college.id);
  const match = hasPreferences(preferences) ? computeMatch(college, preferences) : null;
  const shortName = college.shortName || college.name;
  const tabHref = (id) => (id === 'info' ? `/colleges/${slug}` : `/colleges/${slug}/${id}`);
  const rating = Number(college.rating || 0);
  const offerings = college.collegeCourses || [];
  const courseOptions = [...new Set(offerings.map((o) => o.course?.name).filter(Boolean))];
  const approvals = approvalLabels(college);
  const naac = approvals.find((a) => /naac/i.test(a));
  const website = safeHref(college.website);
  const highlights = Array.isArray(college.highlights) && college.highlights.length
    ? college.highlights
    : approvals.map((a) => `${a} Approved`);
  const durations = offerings.map((o) => parseFloat(o.duration)).filter(Boolean);
  const durationRange = durations.length
    ? (Math.min(...durations) === Math.max(...durations) ? `${Math.min(...durations)} Years` : `${Math.min(...durations)} - ${Math.max(...durations)} Years`)
    : null;

  const statBoxes = [
    { label: 'Est. Year', value: college.establishedYear },
    { label: 'University Type', value: college.universityType },
    { label: 'Approvals', value: approvals.slice(0, 3).join(', ') },
    { label: 'Learning Mode', value: college.learningMode },
    { label: 'Courses Offered', value: offerings.length ? `${offerings.length}+` : null },
    { label: 'Students Enrolled', value: college.studentsEnrolled ? `${college.studentsEnrolled.toLocaleString('en-IN')}+` : null },
  ].filter((s) => s.value);

  // ------------------------------------------------------------------ tabs
  const renderSection = (id, label) =>
    sections[id] ? <Card className="p-6"><RichText text={sections[id]} /></Card> : <EmptySection label={label} />;

  const renderTab = () => {
    switch (activeTab.id) {
      case 'info':
        return (
          <div className="space-y-4">
            <Card className="overflow-hidden">
              <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100">
                <div className="w-9 h-9 rounded-full bg-[#0b4bd6] text-white text-[10px] font-black flex items-center justify-center">{BRAND.name.slice(0, 2).toUpperCase()}</div>
                <div className="leading-tight">
                  <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#f97316]">{BRAND.name} Team <CheckCircle2 className="w-4 h-4 text-emerald-500" /></div>
                  <div className="text-xs text-slate-500">Content Curator | Updated {timeAgo(college.updatedAt)}</div>
                </div>
              </div>
              <LatestUpdates college={college} />
              <div className="p-6 space-y-4">
                {college.overview && <p className="text-[14px] text-slate-700 leading-relaxed whitespace-pre-line">{college.overview}</p>}
                {sections.info && <RichText text={sections.info} />}
                {!college.overview && !sections.info && <p className="text-sm text-slate-500">Information will be updated soon.</p>}
              </div>
            </Card>

            <CoursesFeesTable college={college} tabHref={tabHref} onEnquire={() => setCounsellingModalOpen(true)} />

            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-4">
              <PlacementsCard college={college} shortName={shortName} to={tabHref('placement')} compact />
              <RatingSummary college={college} reviews={reviews} reviewsHref={tabHref('reviews')} />
            </div>

            <ReviewCards reviews={reviews} college={college} reviewsHref={tabHref('reviews')} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CampusLocation college={college} />
              <SimilarColleges college={college} />
            </div>
          </div>
        );

      case 'courses': {
        return (
          <div className="space-y-4">
            {offerings.length > 0 && (
              <Card className="p-5">
                <h2 className="text-[17px] font-extrabold text-[#0b1f4f] mb-3">Apply to {shortName} programmes</h2>
                <div className="divide-y divide-slate-100">
                  {offerings.map((c) => (
                    <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-slate-900">{c.course?.name || 'Programme'}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{c.duration} • {c.seats || '—'} seats • {c.mode}{c.eligibility ? ` • ${c.eligibility}` : ''}</div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-[11px] text-slate-400">Total fees</div>
                          <div className="text-sm font-bold text-[#0b4bd6]">₹{formatFeeShort(c.totalFee) || '—'}</div>
                        </div>
                        <button type="button" onClick={() => handleOpenApply(c.course?.id || c.courseId || '')} className="px-4 py-1.5 bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-bold rounded-md cursor-pointer">Apply</button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
            {sections.courses ? <Card className="p-6"><RichText text={sections.courses} /></Card> : offerings.length === 0 && <EmptySection label="Courses & fees" />}
          </div>
        );
      }

      case 'eligibility': {
        const rows = offerings.filter((o) => o.eligibility);
        return (
          <div className="space-y-4">
            {rows.length > 0 && (
              <Card className="p-5">
                <h2 className="text-[17px] font-extrabold text-[#0b1f4f] mb-3">Eligibility by course</h2>
                <div className="divide-y divide-slate-100">
                  {rows.map((o) => (
                    <div key={o.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[13px]">
                      <span className="font-semibold text-slate-900">{o.course?.name}</span>
                      <span className="text-slate-600">{o.eligibility}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
            {sections.eligibility ? <Card className="p-6"><RichText text={sections.eligibility} /></Card> : rows.length === 0 && <EmptySection label="Eligibility" />}
          </div>
        );
      }

      case 'placement':
        return (
          <div className="space-y-4">
            <PlacementsCard college={college} shortName={shortName} />
            {sections.placement && <Card className="p-6"><RichText text={sections.placement} /></Card>}
          </div>
        );

      case 'reviews':
        return (
          <div className="space-y-4">
            <RatingSummary college={college} reviews={reviews} reviewsHref={tabHref('reviews')} />
            <Card className="p-6 space-y-5">
              <h2 className="text-[17px] font-extrabold text-[#0b1f4f]">Student Reviews &amp; Ratings</h2>
              <div className="space-y-3">
                {reviews.length === 0 && <p className="text-sm text-slate-400">No reviews yet. Be the first to share your experience.</p>}
                {reviews.map((r) => (
                  <div key={r.id} className="p-4 rounded-lg border border-slate-100 bg-slate-50/60 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-800 text-sm">{r.studentName}{r.courseName ? ` — ${r.courseName}` : ''}</span>
                      <Stars value={r.rating} size="w-3.5 h-3.5" />
                    </div>
                    {r.title && <p className="text-sm font-semibold text-slate-700">{r.title}</p>}
                    <p className="text-sm text-slate-600">{r.content}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSubmitReview} className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">{user ? 'Write a Review' : 'Log in to write a review'}</h3>
                {reviewSuccess && <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-xs font-semibold">Review submitted successfully!</div>}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setReviewForm({ ...reviewForm, rating: n })} className="cursor-pointer" aria-label={`${n} star`}>
                      <Star className={`w-6 h-6 ${n <= reviewForm.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
                    </button>
                  ))}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input type="text" value={reviewForm.courseName} onChange={(e) => setReviewForm({ ...reviewForm, courseName: e.target.value })} placeholder="Your course (e.g. B.Tech CSE)" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:border-[#0b4bd6] focus:outline-hidden" />
                  <input type="text" value={reviewForm.title} onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })} placeholder="Review title (optional)" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:border-[#0b4bd6] focus:outline-hidden" />
                </div>
                <textarea rows={4} required value={reviewForm.content} onChange={(e) => setReviewForm({ ...reviewForm, content: e.target.value })} placeholder="Share your experience about academics, placements, campus life..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:border-[#0b4bd6] focus:outline-hidden" />
                <button type="submit" disabled={reviewSubmitting} className="px-5 py-2 bg-[#0b4bd6] hover:bg-[#0a3fb4] disabled:opacity-60 text-white font-bold text-sm rounded-lg cursor-pointer">
                  {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            </Card>
          </div>
        );

      case 'gallery':
        return gallery.length ? (
          <Card className="p-5">
            <h2 className="text-[17px] font-extrabold text-[#0b1f4f] mb-4">{shortName} Gallery</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {gallery.map((src, i) => (
                <button key={i} type="button" onClick={() => setLightbox(src)} className="aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 cursor-zoom-in">
                  <img src={src} alt={`${shortName} campus ${i + 1}`} loading="lazy" className="w-full h-full object-cover hover:scale-105 transition-transform" />
                </button>
              ))}
            </div>
          </Card>
        ) : <EmptySection label="Gallery" />;

      case 'news':
        return (
          <div className="space-y-4">
            {(college.latestUpdates || []).length > 0 && <Card className="overflow-hidden"><LatestUpdates college={college} expandedByDefault /></Card>}
            {sections.news ? <Card className="p-6"><RichText text={sections.news} /></Card> : !(college.latestUpdates || []).length && <EmptySection label="News" />}
            <Link to="/articles" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b4bd6] hover:underline">Read all articles <ChevronRight className="w-4 h-4" /></Link>
          </div>
        );

      case 'qna':
        return (
          <div className="space-y-4">
            {renderSection('qna', 'Q&A')}
            <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-700">Have a question about {shortName}? Ask our community.</p>
              <Link to="/qna" className="px-4 py-2 rounded-md bg-[#0b4bd6] text-white text-sm font-semibold">Ask a Question</Link>
            </Card>
          </div>
        );

      case 'compare':
        return (
          <Card className="p-6 space-y-4">
            <h2 className="text-[17px] font-extrabold text-[#0b1f4f]">Compare {shortName} with other colleges</h2>
            <p className="text-sm text-slate-600">Compare fees, placements, rankings and cutoffs side by side with up to 3 other colleges.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => addToCompare(college)} className="px-5 py-2.5 rounded-md border border-[#0b4bd6] text-[#0b4bd6] text-sm font-semibold hover:bg-blue-50 cursor-pointer">+ Add {shortName} to compare</button>
              <Link to="/compare" className="px-5 py-2.5 rounded-md bg-[#0b4bd6] text-white text-sm font-semibold">Go to Compare</Link>
            </div>
          </Card>
        );

      default:
        return renderSection(activeTab.id, activeTab.label);
    }
  };

  const primaryTabs = COLLEGE_TABS.slice(0, PRIMARY_TAB_COUNT);
  const moreTabs = COLLEGE_TABS.slice(PRIMARY_TAB_COUNT);
  const activeInMore = moreTabs.some((t) => t.id === activeTab.id);

  // ------------------------------------------------------------------ page
  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-32 flex-1">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mb-3">
          <Link to="/" className="hover:text-[#0b4bd6]">Home</Link><ChevronRight className="w-3 h-3" />
          <Link to="/colleges" className="hover:text-[#0b4bd6]">Colleges</Link><ChevronRight className="w-3 h-3" />
          <span className="text-slate-700">{college.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
          <div className="min-w-0 space-y-4">

            {/* -------- Header card: identity + photo gallery -------- */}
            <Card className="p-5">
              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-5">
                <div className="min-w-0">
                  <div className="flex items-start gap-4">
                    <div className="shrink-0 rounded-lg border border-slate-200 p-1.5 bg-white"><CollegeLogo college={college} size={84} className="!rounded-md" /></div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-[22px] font-extrabold text-[#0b1f4f] leading-tight">{college.name}</h1>
                        {naac && <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10.5px] font-bold border border-emerald-200">{naac.toUpperCase().startsWith('NAAC') ? naac : `NAAC ${naac}`}</span>}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-600">
                        <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{[college.city, college.state].filter(Boolean).join(', ')}</span>
                        {approvals.slice(0, 2).map((a) => <span key={a} className="flex items-center gap-1"><BadgeCheck className="w-3.5 h-3.5 text-amber-500" />{a}</span>)}
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-[12px]">
                        <Stars value={rating} />
                        <Link to={tabHref('reviews')} className="font-bold text-slate-800 hover:underline">{rating.toFixed(1)}/5</Link>
                        <span className="text-slate-500">({(college.reviewCount || 0).toLocaleString('en-IN')} Reviews)</span>
                        <Link to={tabHref('reviews')} className="font-semibold text-[#0b4bd6] hover:underline">Write a Review</Link>
                      </div>
                      {match ? (
                        <div className="mt-3 inline-flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                          <MatchRing score={match.score} size={52} stroke={5} showCaption={false} />
                          <div className="leading-tight">
                            <div className="text-[11px] text-slate-500">Your Best Match Score</div>
                            <MatchChip score={match.score} className="mt-0.5" />
                            <div className="text-[11px] text-slate-600 mt-1">{match.reasons[0]}</div>
                          </div>
                        </div>
                      ) : (
                        <Link to="/quiz" className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0b4bd6] hover:underline">✨ See your Best Match Score for this college →</Link>
                      )}
                    </div>
                  </div>
                  {college.overview && <p className="mt-3 text-[12.5px] text-slate-600 leading-relaxed line-clamp-4">{college.overview}</p>}

                  {statBoxes.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
                      {statBoxes.slice(0, 5).map((s) => (
                        <div key={s.label} className="rounded-lg border border-slate-200 px-2.5 py-2">
                          <div className="text-[10px] text-slate-500">{s.label}</div>
                          <div className="text-[12px] font-extrabold text-[#0b1f4f] leading-tight mt-0.5 line-clamp-2">{s.value}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {website && (
                      <a href={website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0b2a6f] hover:bg-[#0a2259] text-white text-[12px] font-bold">
                        Visit Official Website <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button type="button" onClick={handleBrochure} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-300 text-slate-700 hover:border-[#0b4bd6] text-[12px] font-semibold cursor-pointer">
                      <Download className="w-3.5 h-3.5" /> Download Brochure
                    </button>
                    <button type="button" onClick={() => toggleWishlist(college)} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-md border text-[12px] font-semibold cursor-pointer ${isWishlisted ? 'border-rose-300 text-rose-600 bg-rose-50' : 'border-slate-300 text-slate-700 hover:border-[#0b4bd6]'}`}>
                      <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-rose-500' : ''}`} /> {isWishlisted ? 'Shortlisted' : 'Add to Shortlist'}
                    </button>
                    <button type="button" onClick={() => addToCompare(college)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-300 text-slate-700 hover:border-[#0b4bd6] text-[12px] font-semibold cursor-pointer">
                      + Compare
                    </button>
                  </div>
                </div>

                {/* Photo + thumbnails */}
                <div className="min-w-0">
                  <div className="relative rounded-lg overflow-hidden bg-gradient-to-br from-[#0b2a6f] to-[#2563eb] aspect-[16/10]">
                    {heroImage && <img src={heroImage} alt={college.name} className="absolute inset-0 w-full h-full object-cover" />}
                    {!heroImage && <div className="absolute inset-0 flex items-center justify-center text-white/30 text-5xl font-black">{shortName.slice(0, 3).toUpperCase()}</div>}
                    {gallery.length > 0 && (
                      <button type="button" onClick={() => setLightbox(gallery[0])} className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-black/65 hover:bg-black/80 text-white text-[11px] font-semibold cursor-pointer">
                        <Camera className="w-3.5 h-3.5" /> View All Photos ({gallery.length}{gallery.length >= 25 ? '+' : ''})
                      </button>
                    )}
                  </div>
                  {thumbs.length > 0 && (
                    <div className="mt-2 grid grid-cols-5 gap-2">
                      {thumbs.map((src, i) => (
                        <button key={i} type="button" onClick={() => setLightbox(src)} className="aspect-[4/3] rounded-md overflow-hidden bg-slate-100 cursor-zoom-in">
                          <img src={src} alt="" loading="lazy" onError={(e) => { e.currentTarget.parentElement.style.display = 'none'; }} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>

            {/* -------- Tab bar -------- */}
            <div ref={tabBarRef} className="sticky top-[72px] lg:top-[148px] z-30 bg-white rounded-xl border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
              <nav className="flex items-center overflow-x-auto hide-scrollbar px-2">
                {primaryTabs.map((t) => (
                  <Link key={t.id} to={tabHref(t.id)}
                    className={`relative px-3.5 py-3.5 text-[12.5px] whitespace-nowrap font-semibold transition-colors ${t.id === activeTab.id ? 'text-[#0b4bd6]' : 'text-slate-700 hover:text-[#0b4bd6]'}`}>
                    <span className="inline-flex items-center gap-1.5">
                      {t.label}
                      {t.badge && <span className="px-1.5 py-px rounded bg-orange-100 text-[#ea580c] text-[9px] font-extrabold">{t.badge}</span>}
                    </span>
                    {t.id === activeTab.id && <span className="absolute left-2 right-2 bottom-0 h-[3px] bg-[#0b4bd6] rounded-t" />}
                  </Link>
                ))}
                <div className="relative">
                  <button type="button" onClick={() => setMoreOpen((v) => !v)} onBlur={() => setTimeout(() => setMoreOpen(false), 150)}
                    className={`px-3.5 py-3.5 text-[12.5px] whitespace-nowrap font-semibold inline-flex items-center gap-1 cursor-pointer ${activeInMore ? 'text-[#0b4bd6]' : 'text-slate-700 hover:text-[#0b4bd6]'}`}>
                    {activeInMore ? activeTab.label : 'More'} <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  {moreOpen && (
                    <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-40">
                      {moreTabs.map((t) => (
                        <Link key={t.id} to={tabHref(t.id)} className={`block px-4 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-[#0b4bd6] ${t.id === activeTab.id ? 'text-[#0b4bd6]' : 'text-slate-700'}`}>{t.label}</Link>
                      ))}
                    </div>
                  )}
                </div>
              </nav>
            </div>

            {/* -------- Active tab -------- */}
            {renderTab()}
          </div>

          {/* -------- Right sidebar -------- */}
          <aside className="space-y-4">
            {highlights.length > 0 && (
              <Card className="p-4">
                <h3 className="text-[14px] font-extrabold text-[#0b1f4f] mb-3">Why Choose {shortName}?</h3>
                <ul className="space-y-2">
                  {highlights.slice(0, 7).map((h) => (
                    <li key={h} className="flex items-center gap-2.5 text-[12px] text-slate-700"><Check className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={3} />{h}</li>
                  ))}
                </ul>
              </Card>
            )}

            <Card className="p-4">
              <h3 className="text-[14px] font-extrabold text-[#0b1f4f] mb-3">Key Highlights</h3>
              <dl className="space-y-3 text-[12px]">
                {[
                  ['University Type', college.universityType && `${college.universityType} University`],
                  ['Recognitions', approvals.join(', ')],
                  ['Learning Mode', college.learningMode],
                  ['Duration', durationRange],
                  ['Total Fees (from)', college.topCourseFee ? formatINR(college.topCourseFee) : null],
                ].filter(([, v]) => v).map(([k, v]) => (
                  <div key={k}><dt className="text-[10.5px] text-slate-500">{k}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>
                ))}
              </dl>
            </Card>

            <div className="rounded-xl bg-[#fff3e6] border border-[#fde0c2] p-4">
              <h3 className="text-[13.5px] font-extrabold text-[#0b1f4f]">Need Help Choosing the Right Course?</h3>
              <p className="text-[11.5px] text-slate-600 mt-1 mb-3">Talk to our education experts.</p>
              <button type="button" onClick={() => setCounsellingModalOpen(true)} className="w-full py-2.5 rounded-md bg-[#f97316] hover:bg-[#ea580c] text-white text-[12.5px] font-bold cursor-pointer">Talk to Counsellor</button>
              <a href={whatsappLink(`Hi ${BRAND.name}, I want to know more about ${college.name}.`)} target="_blank" rel="noreferrer" className="mt-2 w-full py-2.5 rounded-md bg-[#17a34a] hover:bg-[#12883e] text-white text-[12.5px] font-bold flex items-center justify-center gap-2">
                <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
              </a>
            </div>

            <Card className="p-4">
              <h3 className="text-[14px] font-extrabold text-[#0b1f4f] mb-2">Brochure &amp; Important Links</h3>
              <ul className="divide-y divide-slate-100 text-[12px] font-semibold">
                {[
                  [Download, 'Download Brochure', handleBrochure, null],
                  [Wallet, 'Fee Structure (All Courses)', null, tabHref('courses')],
                  [ListChecks, 'Admission Process', null, tabHref('admission')],
                  [Award, 'Scholarships', null, tabHref('scholarship')],
                  [FileText, 'Student Reviews', null, tabHref('reviews')],
                ].map(([Icon, label, onClick, to]) => (
                  <li key={label}>
                    {to ? (
                      <Link to={to} className="flex items-center gap-2.5 py-2.5 text-[#0b4bd6] hover:underline"><Icon className="w-4 h-4" />{label}</Link>
                    ) : (
                      <button type="button" onClick={onClick} className="w-full flex items-center gap-2.5 py-2.5 text-[#0b4bd6] hover:underline cursor-pointer"><Icon className="w-4 h-4" />{label}</button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <EnquireForm college={college} courseOptions={courseOptions} />
          </aside>
        </div>
      </div>

      {/* Sticky action system: Enquire/Apply + Compare + Shortlist + Counsellor */}
      <CollegeActionBar
        college={college}
        naac={naac}
        match={match}
        isCompared={isCompared}
        isShortlisted={isWishlisted}
        onEnquire={() => setEnquiryOpen(true)}
        onCompare={() => (isCompared ? navigate('/compare') : addToCompare(college))}
        onShortlist={() => toggleWishlist(college)}
        onCounsellor={() => setCounsellingModalOpen(true)}
      />
      <EnquiryModal
        open={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        college={college}
        courseOptions={courseOptions}
        onApply={() => handleOpenApply()}
      />

      <Footer />
      <CounsellingModal />
      <AuthModal />
      <CityModal />

      {/* Gallery lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <button type="button" aria-label="Close" className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"><X className="w-5 h-5" /></button>
          <img src={lightbox} alt="" className="max-w-full max-h-[85vh] rounded-lg" />
        </div>
      )}

    </div>
  );
};

export default CollegeDetailPage;


