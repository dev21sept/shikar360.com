import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Building2, GitCompare, Award } from 'lucide-react';
import Header from '../components/Header';
import HeroSection from '../components/HeroSection';
import CategoryCards from '../components/CategoryCards';
import WhyChooseUs from '../components/WhyChooseUs';
import TopUniversitiesByCategory from '../components/TopUniversitiesByCategory';
import ProgramFinder from '../components/ProgramFinder';
import TestimonialsAndStats from '../components/TestimonialsAndStats';
import CTABanner from '../components/CTABanner';
import Footer from '../components/Footer';
import WhatsAppTab from '../components/WhatsAppTab';
import AuthModal from '../components/AuthModal';
import LeadModal from '../components/LeadModal';

export default function HomePage() {
  const navigate = useNavigate();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [leadModalOpen, setLeadModalOpen] = useState(false);

  const goSearch = (query) => navigate(query ? `/colleges?search=${encodeURIComponent(query)}` : '/colleges');

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans relative">
      <Header
        variant="home"
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenCounselling={() => setLeadModalOpen(true)}
      />

      <main>
        <HeroSection onSearchSubmit={goSearch} onSelectPopularSearch={goSearch} />
        {/* Phone-only shortcuts */}
        <section className="md:hidden px-4 pt-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[[Sparkles, 'Best Match Quiz', '/quiz'], [Building2, 'Colleges', '/colleges'], [GitCompare, 'Compare', '/compare'], [Award, 'Scholarships', '/scholarships']].map(([Icon, label, to]) => (
              <Link key={label} to={to} className="flex flex-col items-center gap-1.5 text-[10.5px] font-semibold text-slate-700">
                <span className="w-12 h-12 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center"><Icon className="w-5 h-5" /></span>{label}
              </Link>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[['Engineering', 'B.Tech'], ['Management', 'MBA'], ['Medical', 'Nursing'], ['Science', 'B.Sc']].map(([label, cat]) => (
              <Link key={label} to={`/colleges?category=${encodeURIComponent(cat)}`} className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-[12.5px] font-bold text-[#0b1f4f]">{label}<span className="block text-[10.5px] font-normal text-slate-500">Explore colleges →</span></Link>
            ))}
          </div>
        </section>
        <CategoryCards onSelectCategory={(card) => navigate(card.link || '/colleges')} />
        <WhyChooseUs />
        <ProgramFinder onOpenCounselling={() => setLeadModalOpen(true)} />
        <TopUniversitiesByCategory />
        <TestimonialsAndStats />
        <CTABanner onOpenCounselling={() => setLeadModalOpen(true)} />
      </main>

      <Footer />
      <WhatsAppTab />

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      <LeadModal isOpen={leadModalOpen} onClose={() => setLeadModalOpen(false)} />
    </div>
  );
}
