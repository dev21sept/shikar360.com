// Adds the extra college-profile data used by the new college detail & compare pages
// (placement stats, recruiters, highlights, enrolment, learning mode).
// Safe to re-run: it only updates those columns for the listed slugs.
//   node seedDesignData.js
// NOTE: figures below are SAMPLE data for demo purposes - replace with verified numbers
// from Admin -> Colleges before going live.
import 'dotenv/config';
import sequelize from './config/database.js';
import { addMissingColumns } from './config/migrate.js';
import { College, Review } from './models/index.js';

const RECRUITERS = ['Deloitte', 'Wipro', 'HCL', 'Infosys', 'ICICI Bank', 'KPMG', 'Amazon', 'TATA', 'HDFC Bank', 'PwC', 'Tech Mahindra', 'Accenture'];

const mk = (highest, average, median, rate, trend) => ({
  highest, average, median, rate, recruitersCount: 100, year: 2023,
  trend: trend.map((avg, i) => ({ year: 2021 + i, avg })),
});

const DATA = {
  'amity-university': {
    studentsEnrolled: 50000, learningMode: '100% Online',
    placementStats: mk(12.75, 5.1, 4.2, 92, [3.6, 4.2, 5.1, 5.6]),
  },
  'manipal-university': {
    studentsEnrolled: 35000, learningMode: '100% Online',
    placementStats: mk(11.0, 4.6, 3.9, 90, [3.4, 3.9, 4.6, 5.0]),
  },
  'chandigarh-university': {
    studentsEnrolled: 40000, learningMode: '100% Online',
    placementStats: mk(15.0, 4.8, 4.0, 88, [3.5, 4.1, 4.8, 5.2]),
  },
  lpu: {
    studentsEnrolled: 60000, learningMode: '100% Online',
    placementStats: mk(18.0, 6.2, 5.0, 91, [4.4, 5.2, 6.2, 6.8]),
  },
  'iit-bombay': {
    studentsEnrolled: 11000, learningMode: 'On Campus',
    placementStats: mk(120.0, 21.8, 19.0, 97, [17.5, 19.2, 21.8, 23.0]),
  },
  'bits-pilani': {
    studentsEnrolled: 18000, learningMode: 'On Campus',
    placementStats: mk(60.0, 18.5, 16.0, 95, [14.8, 16.2, 18.5, 19.4]),
  },
  'vit-vellore': {
    studentsEnrolled: 45000, learningMode: 'On Campus',
    placementStats: mk(44.0, 9.2, 7.5, 90, [7.0, 8.1, 9.2, 9.8]),
  },
  'srm-university': {
    studentsEnrolled: 52000, learningMode: 'On Campus',
    placementStats: mk(42.0, 7.6, 6.2, 88, [5.9, 6.7, 7.6, 8.1]),
  },
};

const HIGHLIGHTS = [
  'UGC & AICTE Entitled',
  'NAAC Accredited',
  'Industry Relevant Curriculum',
  'Top Recruiters & Placements',
  'Flexible Learning',
  'Career Support & Mentorship',
];

// Sample campus photos (replace with the college's own photos from Admin -> Colleges).
const PHOTOS = [
  'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1564981797816-1043664bf78d?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200&auto=format&fit=crop&q=80',
];

const SAMPLE_REVIEWS = [
  { studentName: 'Rahul Sharma', courseName: 'Online MBA - 2024 Batch', rating: 4.5, content: 'Great learning experience. The curriculum is very relevant and faculties are very supportive.' },
  { studentName: 'Priya Verma', courseName: 'Online MBA - 2023 Batch', rating: 4.0, content: 'Well structured program with good industry exposure. Study material and webinars are very helpful.' },
  { studentName: 'Amit Kumar', courseName: 'Online MCA - 2023 Batch', rating: 4.5, content: 'Excellent faculty support and doubt resolution. Placement support is also good.' },
  { studentName: 'Neha Singh', courseName: 'Online MBA - 2024 Batch', rating: 4.0, content: 'Overall a good experience. Flexible learning with updated content. Student support is excellent.' },
];

await sequelize.authenticate();
await addMissingColumns(sequelize);

let updated = 0;
let reviewed = 0;
for (const [slug, data] of Object.entries(DATA)) {
  const college = await College.findOne({ where: { slug } });
  if (!college) { console.log(`- skipped (not found): ${slug}`); continue; }

  const extra = { ...data, recruiters: RECRUITERS, highlights: HIGHLIGHTS };
  // Fill photos only if the admin hasn't added their own (empty, or still the unsplash demo set).
  const gallery = Array.isArray(college.galleryImages) ? college.galleryImages : [];
  const isDemoGallery = gallery.every((u) => String(u).startsWith('https://images.unsplash.com/'));
  if (isDemoGallery) extra.galleryImages = PHOTOS;
  if (!college.bannerUrl) extra.bannerUrl = PHOTOS[0];
  await college.update(extra);
  updated += 1;

  // Only add sample reviews to colleges that have none.
  if ((await Review.count({ where: { collegeId: college.id } })) === 0) {
    for (const r of SAMPLE_REVIEWS) {
      await Review.create({ ...r, universityName: college.name, collegeId: college.id, status: 'Approved' });
    }
    reviewed += 1;
  }
}
console.log(`✅ Design data added to ${updated} college(s); sample reviews added to ${reviewed}.`);
await sequelize.close();
