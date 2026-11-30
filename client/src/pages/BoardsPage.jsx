import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import CounsellingModal from '../components/CounsellingModal';
import AuthModal from '../components/AuthModal';
import CityModal from '../components/CityModal';
import { Search, Landmark, Calendar, ChevronRight } from 'lucide-react';
import { getBoards } from '../services/api';

const statusStyles = {
  Upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
  Ongoing: 'bg-amber-50 text-amber-700 border-amber-200',
  'Result Declared': 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

const BoardsPage = () => {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('');

  useEffect(() => {
    fetchBoards();
  }, [searchTerm, classFilter]);

  const fetchBoards = async () => {
    setLoading(true);
    const params = {};
    if (searchTerm) params.search = searchTerm;
    if (classFilter) params.className = classFilter;
    const res = await getBoards(params);
    if (res && res.success) {
      setBoards(res.boards || []);
    }
    setLoading(false);
  };

  const formatDate = (d) => {
    if (!d) return 'TBA';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-[#f8f9fb] flex flex-col font-sans">
      <Header />
      <WhatsAppTab />

      <div className="bg-gradient-to-r from-indigo-600 to-blue-700 text-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-indigo-100 text-xs font-bold uppercase tracking-wider mb-2">
            <Landmark className="w-4 h-4" />
            <span>Board Exams</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold mb-2">Class 10 &amp; 12 Board Exams</h1>
          <p className="text-xs sm:text-sm text-blue-50 max-w-2xl">
            Date sheets, syllabus, exam pattern, preparation tips and results for every state and national board.
          </p>

          <div className="mt-5 max-w-xl flex items-center gap-3">
            <div className="flex-1 flex items-center bg-white rounded-xl px-3 py-2.5 shadow-lg">
              <Search className="w-4 h-4 text-gray-400 mr-2 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search board by name..."
                className="w-full bg-transparent text-xs sm:text-sm focus:outline-none text-slate-800 placeholder-slate-400"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 shadow-lg focus:outline-none"
            >
              <option value="">All Classes</option>
              <option value="Class 10">Class 10</option>
              <option value="Class 12">Class 12</option>
            </select>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        {loading ? (
          <div className="text-center text-sm text-slate-400 py-16">Loading boards...</div>
        ) : boards.length === 0 ? (
          <div className="text-center text-sm text-slate-400 py-16">No boards found.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {boards.map((b, idx) => (
              <Link
                key={b.id}
                to={`/boards/${b.slug}`}
                style={{ animationDelay: `${idx * 60}ms` }}
                className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs hover-lift animate-fadeIn flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                      <Landmark className="w-5 h-5 text-indigo-600" />
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${statusStyles[b.status] || statusStyles.Upcoming}`}>
                      {b.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mb-1 leading-snug">{b.name}</h3>
                  <p className="text-[11px] text-slate-500 mb-3">{b.className} • {b.state}</p>
                </div>
                <div className="pt-4 mt-4 border-t border-gray-50 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Result: <strong className="text-slate-800">{formatDate(b.resultDate)}</strong>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <Footer />
      <CounsellingModal />
      <AuthModal />
      <CityModal />
    </div>
  );
};

export default BoardsPage;
