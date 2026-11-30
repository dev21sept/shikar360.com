import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import CounsellingModal from '../components/CounsellingModal';
import AuthModal from '../components/AuthModal';
import CityModal from '../components/CityModal';
import RichText from '../components/RichText';
import { Landmark, Calendar, ExternalLink, ChevronRight } from 'lucide-react';
import { getBoardBySlug } from '../services/api';
import { useAuth } from '../context/AuthContext';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'syllabus', label: 'Syllabus' },
  { id: 'pattern', label: 'Exam Pattern' },
  { id: 'prep', label: 'Preparation Tips' },
];

const BoardDetailPage = () => {
  const { slug } = useParams();
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const { setCounsellingModalOpen } = useAuth();

  useEffect(() => {
    (async () => {
      setLoading(true);
      const res = await getBoardBySlug(slug);
      if (res && res.success) setBoard(res.board);
      setLoading(false);
    })();
  }, [slug]);

  const formatDate = (d) => {
    if (!d) return 'TBA';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex flex-col font-sans">
        <Header />
        <div className="text-center text-sm text-slate-400 py-24 flex-1">Loading board details...</div>
        <Footer />
      </div>
    );
  }

  if (!board) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex flex-col font-sans">
        <Header />
        <div className="text-center text-sm text-slate-400 py-24 flex-1">
          Board not found. <Link to="/boards" className="text-[#1a56db] font-semibold">Browse all boards</Link>
        </div>
        <Footer />
      </div>
    );
  }

  const tabContent = {
    overview: board.overview,
    syllabus: board.syllabus,
    pattern: board.examPattern,
    prep: board.preparationTips,
  };

  return (
    <div className="min-h-screen bg-[#f8f9fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />

      <div className="bg-gradient-to-r from-indigo-600 to-blue-700 text-white py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-indigo-100 text-xs mb-2">
            <Link to="/boards" className="hover:underline">Board Exams</Link>
            <ChevronRight className="w-3 h-3" />
            <span>{board.name}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <Landmark className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold">{board.name}</h1>
              <p className="text-xs text-blue-100">{board.className} • {board.state} • {board.status}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="flex overflow-x-auto border-b border-gray-100">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === t.id ? 'border-[#1a56db] text-[#1a56db]' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="p-6">
            {tabContent[activeTab] ? (
              <RichText text={tabContent[activeTab]} />
            ) : (
              <p className="text-xs text-slate-400">Content coming soon for this section.</p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Important Dates</h3>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Exam Start</span>
              <strong className="text-slate-800">{formatDate(board.examStartDate)}</strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Exam End</span>
              <strong className="text-slate-800">{formatDate(board.examEndDate)}</strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Result</span>
              <strong className="text-slate-800">{formatDate(board.resultDate)}</strong>
            </div>
            {board.officialWebsite && (
              <a href={board.officialWebsite} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[11px] text-[#1a56db] font-semibold hover:underline pt-1">
                Official Website <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5">
            <button
              onClick={() => setCounsellingModalOpen(true)}
              className="w-full py-2.5 bg-[#1a56db] text-white text-xs font-bold rounded-lg hover:bg-blue-700"
            >
              Get Free Guidance
            </button>
          </div>
        </div>
      </div>

      <Footer />
      <CounsellingModal />
      <AuthModal />
      <CityModal />
    </div>
  );
};

export default BoardDetailPage;
