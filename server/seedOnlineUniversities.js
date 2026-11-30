// Adds a set of ONLINE universities (courses with mode "Online") so the Online / Offline university
// sections have data. Safe to re-run: existing universities (same slug) are updated, not duplicated.
//   node seedOnlineUniversities.js
// NOTE: fees, ratings and placement figures are SAMPLE data - replace with verified numbers in Admin -> Colleges.
import 'dotenv/config';
import sequelize from './config/database.js';
import { addMissingColumns } from './config/migrate.js';
import { College, Course, CollegeCourse } from './models/index.js';

const PHOTOS = [
  'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200&auto=format&fit=crop&q=80',
];
const RECRUITERS = ['Deloitte', 'Wipro', 'HCL', 'Infosys', 'ICICI Bank', 'KPMG', 'Amazon', 'TATA', 'HDFC Bank', 'PwC', 'Tech Mahindra', 'Accenture'];
const HIGHLIGHTS = ['UGC-DEB Entitled', 'Live & recorded sessions', 'Industry relevant curriculum', 'Career support & placement assistance', 'Flexible 100% online learning', 'Exams from home'];

// [slug, name, shortName, city, state, est, approvals, rating, reviews, [mba, bba, bca, mca] fees, highest, average, rate]
const UNIS = [
  ['amity-university-online', 'Amity University Online', 'Amity Online', 'Noida', 'Uttar Pradesh', 2005, 'UGC, AICTE, NAAC A+', 4.2, 512, [175000, 120000, 150000, 180000], 12.75, 5.1, 92],
  ['manipal-university-online', 'Manipal University Online', 'Manipal Online', 'Jaipur', 'Rajasthan', 2011, 'UGC, AICTE, NAAC A+', 4.1, 436, [195000, 135000, 155000, 190000], 11.0, 4.6, 90],
  ['lpu-online', 'LPU Online', 'LPU Online', 'Phagwara', 'Punjab', 2005, 'UGC, AICTE, NAAC A++', 4.3, 612, [160000, 110000, 140000, 170000], 18.0, 6.2, 95],
  ['chandigarh-university-online', 'Chandigarh University Online', 'CU Online', 'Mohali', 'Punjab', 2012, 'UGC, AICTE, NAAC A+', 4.0, 398, [170000, 115000, 145000, 175000], 15.0, 4.8, 88],
  ['jain-university-online', 'Jain University Online', 'Jain Online', 'Bengaluru', 'Karnataka', 2009, 'UGC, AICTE, NAAC A++', 4.2, 340, [185000, 125000, 150000, 185000], 14.0, 5.4, 89],
  ['symbiosis-distance-learning', 'Symbiosis Centre for Distance Learning', 'SCDL', 'Pune', 'Maharashtra', 2001, 'UGC, AICTE, NAAC A++', 4.1, 289, [150000, 100000, 130000, 165000], 12.0, 5.0, 86],
  ['nmims-global-access', 'NMIMS Global Access School', 'NMIMS Global', 'Mumbai', 'Maharashtra', 1981, 'UGC, AICTE, NAAC A+', 4.4, 455, [210000, 140000, 160000, 195000], 20.0, 7.1, 93],
  ['dy-patil-university-online', 'DY Patil University Online', 'DY Patil Online', 'Navi Mumbai', 'Maharashtra', 2002, 'UGC, AICTE, NAAC A', 4.0, 214, [155000, 105000, 135000, 160000], 10.5, 4.4, 84],
  ['gla-university-online', 'GLA University Online', 'GLA Online', 'Mathura', 'Uttar Pradesh', 2010, 'UGC, AICTE, NAAC A+', 4.0, 187, [140000, 95000, 125000, 150000], 9.5, 4.2, 82],
];

const COURSES = [
  { name: 'MBA', slug: 'mba', level: 'PG', durationMonths: 24, years: '2 Years', eligibility: 'Graduation in any discipline, min. 40% marks' },
  { name: 'BBA', slug: 'bba', level: 'UG', durationMonths: 36, years: '3 Years', eligibility: '12th pass in any stream, min. 40% marks' },
  { name: 'BCA', slug: 'bca', level: 'UG', durationMonths: 36, years: '3 Years', eligibility: '12th pass with Mathematics, min. 40% marks' },
  { name: 'MCA', slug: 'mca', level: 'PG', durationMonths: 24, years: '2 Years', eligibility: 'Graduation with Mathematics / Computer Science, min. 50% marks' },
];

// Extra programmes so every "Program Finder" group (UG, PG, Certificate, Executive, Doctorate) has data.
// [name, level, months, eligibility]
const EXTRA_COURSES = {
  'B.Com': ['UG', 36, '12th pass in any stream, min. 40% marks'],
  'M.Com': ['PG', 24, 'Graduation in Commerce, min. 45% marks'],
  'Certificate in Data Science': ['Certificate', 6, 'Open to all (graduation preferred)'],
  'Certificate in Business Analytics': ['Certificate', 6, 'Open to all (graduation preferred)'],
  'Diploma in Digital Marketing': ['Diploma', 12, '12th pass in any stream'],
  'Executive MBA': ['PG', 18, 'Graduation + minimum 2 years of work experience'],
  'Doctor of Business Administration (DBA)': ['PhD', 36, 'Master degree + minimum 5 years of work experience'],
};
// slug -> [[course name, total fee], ...]
const EXTRA_BY_UNI = {
  'amity-university-online': [['B.Com', 90000], ['Certificate in Data Science', 35000], ['Doctor of Business Administration (DBA)', 450000]],
  'manipal-university-online': [['M.Com', 95000], ['Executive MBA', 280000], ['Doctor of Business Administration (DBA)', 480000]],
  'lpu-online': [['B.Com', 85000], ['Diploma in Digital Marketing', 45000], ['Certificate in Data Science', 30000]],
  'chandigarh-university-online': [['Executive MBA', 250000], ['Doctor of Business Administration (DBA)', 420000], ['Certificate in Business Analytics', 32000]],
  'jain-university-online': [['B.Com', 92000], ['M.Com', 98000], ['Doctor of Business Administration (DBA)', 460000]],
  'symbiosis-distance-learning': [['Diploma in Digital Marketing', 40000], ['Certificate in Business Analytics', 36000], ['Executive MBA', 240000]],
  'nmims-global-access': [['Executive MBA', 320000], ['Doctor of Business Administration (DBA)', 550000], ['Certificate in Data Science', 42000]],
  'dy-patil-university-online': [['B.Com', 80000], ['Certificate in Business Analytics', 30000]],
  'gla-university-online': [['M.Com', 85000], ['Diploma in Digital Marketing', 38000]],
};

await sequelize.authenticate();
await addMissingColumns(sequelize);

// Make sure the four courses exist (reuse existing rows by name).
const courseRows = [];
for (const c of COURSES) {
  let row = await Course.findOne({ where: { name: c.name } });
  if (!row) row = await Course.create({ slug: c.slug, name: c.name, level: c.level, durationMonths: c.durationMonths, eligibility: c.eligibility, isPopular: true });
  courseRows.push({ row, ...c });
}

let created = 0;
let updated = 0;
let order = 1;
for (const [slug, name, shortName, city, state, est, approvalsText, rating, reviewCount, fees, highest, average, rate] of UNIS) {
  const data = {
    name, shortName, city, state, establishedYear: est, universityType: 'Private', country: 'India', approvalsText,
    rating, reviewCount, isFeatured: true, isVerified: true, status: 'active', displayOrder: 100 + order++,
    learningMode: '100% Online', studentsEnrolled: 20000 + reviewCount * 40,
    topCourseName: 'Online MBA', topCourseFee: fees[0], rankingText: 'UGC-DEB entitled online university',
    overview: `${name} offers UGC-entitled online UG and PG programmes with live and recorded sessions, flexible schedules and career support.`,
    bannerUrl: PHOTOS[order % PHOTOS.length], galleryImages: PHOTOS,
    placementStats: { highest, average, median: Math.round(average * 0.85 * 100) / 100, rate, recruitersCount: 100, year: 2023, trend: [0.7, 0.8, 0.9, 1].map((k, i) => ({ year: 2021 + i, avg: Math.round(average * k * 100) / 100 })) },
    recruiters: RECRUITERS, highlights: HIGHLIGHTS,
    highestPackage: `₹${highest} LPA`, averagePackage: `₹${average} LPA`, score: Math.round(rating * 2 * 10) / 10,
  };
  let college = await College.findOne({ where: { slug } });
  if (college) { await college.update(data); updated += 1; } else { college = await College.create({ slug, ...data }); created += 1; }

  for (let i = 0; i < courseRows.length; i += 1) {
    const { row, years, eligibility } = courseRows[i];
    const where = { collegeId: college.id, courseId: row.id };
    const values = {
      totalFee: fees[i], feePerYear: Math.round(fees[i] / (parseFloat(years) || 1)), seats: 500, duration: years, mode: 'Online',
      eligibility, averagePackage: `₹${average} LPA`, highestPackage: `₹${highest} LPA`,
    };
    const existing = await CollegeCourse.findOne({ where });
    if (existing) await existing.update(values); else await CollegeCourse.create({ ...where, ...values });
  }

  for (const [courseName, fee] of EXTRA_BY_UNI[slug] || []) {
    const [level, months, eligibility] = EXTRA_COURSES[courseName];
    let course = await Course.findOne({ where: { name: courseName } });
    if (!course) {
      course = await Course.create({
        slug: courseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''), name: courseName, level, durationMonths: months, eligibility, isPopular: true,
      });
    }
    const years = months >= 12 ? `${months / 12} Year${months === 12 ? '' : 's'}` : `${months} Months`;
    const where = { collegeId: college.id, courseId: course.id };
    const values = { totalFee: fee, feePerYear: months >= 12 ? Math.round(fee / (months / 12)) : fee, seats: 200, duration: months === 18 ? '18 Months' : years, mode: 'Online', eligibility };
    const existing = await CollegeCourse.findOne({ where });
    if (existing) await existing.update(values); else await CollegeCourse.create({ ...where, ...values });
  }
}
console.log(`✅ Online universities: ${created} created, ${updated} updated.`);
await sequelize.close();
