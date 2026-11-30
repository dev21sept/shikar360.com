// Seeds DEMO colleges with full detail-page content (all tabs).
// Non-destructive: upserts by slug, never drops tables or other data.
//   cd server && npm run seed:colleges
//
// NOTE: All numbers (fees, packages, cutoffs, ranks, dates, ratings) are
// approximate SAMPLE data written for this demo. Verify with the official
// institute websites before going live, and edit from Admin → Colleges.

import sequelize from './config/database.js';
import { College } from './models/index.js';
import { addMissingColumns } from './config/migrate.js';

const IMG = (id, w = 900) => `https://images.unsplash.com/${id}?w=${w}&auto=format&fit=crop&q=75`;
const PHOTOS = [
  'photo-1592280771190-3e2e4d571952',
  'photo-1562774053-701939374585',
  'photo-1541339907198-e08756dedf3f',
  'photo-1523050854058-8df90110c9f1',
  'photo-1525921429624-479b6a26d84d',
  'photo-1564981797816-1043664bf78d',
  'photo-1590012314607-cda9d9b699ae',
  'photo-1576495199011-eb94736d05d6',
];

const inr = (n) => {
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} Lacs`;
  return `₹${n.toLocaleString('en-IN')}`;
};

// ---------------------------------------------------------------------------
// Per-college facts. Everything on the detail page is generated from these
// into editable text sections, so admins can later rewrite any of it.
// ---------------------------------------------------------------------------
const COLLEGES = [
  {
    slug: 'iit-delhi', name: 'IIT Delhi - Indian Institute of Technology [IITD]', shortName: 'IITD',
    establishedYear: 1961, universityType: 'Autonomous', city: 'New Delhi', state: 'Delhi NCR',
    address: 'Hauz Khas, New Delhi - 110016', website: 'https://home.iitd.ac.in',
    approvalsText: 'AICTE', score: 10, rating: 4.3, reviewCount: 1005, nirfRanking: 2,
    rankingText: '#2 NIRF Engineering, #4 NIRF Overall',
    topCourseName: 'B.Tech Computer Science and Engineering', topCourseFee: 1174000,
    averagePackage: '₹20.5 LPA', highestPackage: '₹2.1 CPA', campusAcres: 320, faculty: 650, students: 12000,
    exam: 'JEE Advanced + JoSAA counselling',
    courses: [
      ['B.Tech (16 specialisations)', '4 Years', 1174000, '10+2 with PCM, 75% + JEE Advanced'],
      ['M.Tech', '2 Years', 280000, 'B.Tech/BE + GATE'],
      ['MBA', '2 Years', 1150000, 'Graduation 60% + CAT'],
      ['M.Sc', '2 Years', 120000, 'B.Sc + IIT JAM'],
      ['Ph.D', '3-5 Years', 150000, 'PG degree + interview'],
    ],
    cutoffs: [['Computer Science and Engineering', 118], ['Mathematics and Computing', 330], ['Electrical Engineering', 620], ['Mechanical Engineering', 2200], ['Civil Engineering', 4400]],
    departments: ['Computer Science & Engineering', 'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering', 'Chemical Engineering', 'Mathematics', 'Physics', 'Management Studies', 'Humanities & Social Sciences', 'Design'],
    recruiters: ['Google', 'Microsoft', 'Goldman Sachs', 'Qualcomm', 'Uber', 'Amazon', 'Texas Instruments', 'McKinsey'],
    hostelFee: 30000, hostels: 13,
  },
  {
    slug: 'iim-ahmedabad', name: 'IIMA - Indian Institute of Management', shortName: 'IIMA',
    establishedYear: 1961, universityType: 'Autonomous', city: 'Ahmedabad', state: 'Gujarat',
    address: 'Vastrapur, Ahmedabad - 380015', website: 'https://www.iima.ac.in',
    approvalsText: 'UGC', score: 10, rating: 4.5, reviewCount: 58, nirfRanking: 1,
    rankingText: '#1 NIRF Management',
    topCourseName: 'PG Programme in Management (MBA)', topCourseFee: 2750000,
    averagePackage: '₹34 LPA', highestPackage: '₹1.15 CPA', campusAcres: 102, faculty: 110, students: 1300,
    exam: 'CAT + Academic Writing Test & Personal Interview',
    courses: [
      ['PGP (MBA)', '2 Years', 2750000, 'Graduation 50% + CAT'],
      ['PGP Food and Agri-Business Management', '2 Years', 2750000, 'Graduation in agri/allied + CAT'],
      ['PGPX (Executive MBA)', '1 Year', 3500000, 'Graduation + 4 years work experience + GMAT/GRE'],
      ['Ph.D (FPM)', '4-5 Years', 0, 'PG degree + CAT/GMAT/GRE'],
    ],
    cutoffs: [['General', 99.5], ['EWS', 96], ['NC-OBC', 94], ['SC', 85], ['ST', 70]],
    cutoffLabel: 'CAT percentile',
    departments: ['Finance & Accounting', 'Marketing', 'Strategy', 'Economics', 'Organisational Behaviour', 'Production & Quantitative Methods', 'Public Systems Group'],
    recruiters: ['McKinsey', 'BCG', 'Bain', 'Goldman Sachs', 'Accenture Strategy', 'Amazon', 'HUL', 'Tata Administrative Services'],
    hostelFee: 0, hostels: 8,
  },
  {
    slug: 'chandigarh-university', name: 'Chandigarh University - [CU]', shortName: 'CU',
    establishedYear: 2012, universityType: 'Private', city: 'Mohali', state: 'Punjab',
    address: 'NH-05, Gharuan, Mohali, Punjab - 140413', website: 'https://www.cuchd.in',
    approvalsText: 'NCTE, AICTE', score: 9.5, rating: 4.4, reviewCount: 3845, nirfRanking: 32,
    rankingText: '#32 NIRF Engineering, NAAC A+',
    topCourseName: 'BE Computer Science And Engineering', topCourseFee: 1345000,
    averagePackage: '₹6.5 LPA', highestPackage: '₹1.7 CPA', campusAcres: 200, faculty: 1900, students: 30000,
    exam: 'CUCET / JEE Main / merit',
    courses: [
      ['BE (CSE, AI/ML, ECE, ME, Civil)', '4 Years', 1345000, '10+2 PCM 60% + CUCET/JEE Main'],
      ['MBA', '2 Years', 640000, 'Graduation 50% + CUCET/CAT/MAT'],
      ['BBA', '3 Years', 450000, '10+2 any stream 50%'],
      ['B.Pharm', '4 Years', 720000, '10+2 PCB/PCM 60%'],
      ['LLB / BA LLB', '3-5 Years', 650000, 'Graduation / 10+2 + CUCET'],
    ],
    cutoffs: [['BE CSE', 45000], ['BE AI & ML', 52000], ['BE ECE', 70000], ['BE Mechanical', 110000]],
    departments: ['Engineering', 'Management', 'Pharmaceutical Sciences', 'Law', 'Hotel Management', 'Architecture', 'Liberal Arts', 'Agriculture'],
    recruiters: ['Microsoft', 'Amazon', 'Cognizant', 'Capgemini', 'Infosys', 'TCS', 'Wipro', 'Deloitte'],
    hostelFee: 110000, hostels: 18,
  },
  {
    slug: 'srcc-delhi', name: 'Shri Ram College of Commerce - [SRCC]', shortName: 'SRCC',
    establishedYear: 1926, universityType: 'Government', city: 'New Delhi', state: 'Delhi NCR',
    address: 'Maurice Nagar, North Campus, Delhi - 110007', website: 'https://www.srcc.edu',
    approvalsText: 'AICTE', score: 10, rating: 4.3, reviewCount: 336, nirfRanking: 13,
    rankingText: '#13 NIRF College',
    topCourseName: 'B.Com {Hons.}', topCourseFee: 127000,
    averagePackage: '₹10 LPA', highestPackage: '₹35 LPA', campusAcres: 16, faculty: 120, students: 2600,
    exam: 'CUET UG + CSAS counselling',
    courses: [
      ['B.Com (Hons.)', '3 Years', 127000, '10+2 with Maths/Commerce + CUET'],
      ['BA (Hons.) Economics', '3 Years', 127000, '10+2 with Maths + CUET'],
      ['M.Com', '2 Years', 60000, 'B.Com + CUET PG'],
      ['MA Economics', '2 Years', 60000, 'BA Economics + CUET PG'],
    ],
    cutoffs: [['B.Com (Hons.) - General', 798], ['BA (Hons.) Economics - General', 790]],
    cutoffLabel: 'CUET score (out of 800)',
    departments: ['Commerce', 'Economics', 'Global Business Operations'],
    recruiters: ['EY', 'Deloitte', 'KPMG', 'Bain', 'J.P. Morgan', 'Barclays', 'American Express'],
    hostelFee: 80000, hostels: 1,
  },
  {
    slug: 'ihm-pusa-delhi', name: 'Institute of Hotel Management, Catering and Nutrition - [IHM], Pusa', shortName: 'IHM Pusa',
    establishedYear: 1962, universityType: 'Government', city: 'New Delhi', state: 'Delhi NCR',
    address: 'Library Avenue, Pusa, New Delhi - 110012', website: 'https://www.ihmpusa.net',
    approvalsText: 'NCHMCT', score: 10, rating: 4.1, reviewCount: 113, nirfRanking: null,
    rankingText: 'Top 3 Hotel Management institute (NCHMCT)',
    topCourseName: 'B.Sc(HHA) Hospitality And Hotel Administration', topCourseFee: 763000,
    averagePackage: '₹4.5 LPA', highestPackage: '₹12 LPA', campusAcres: 10, faculty: 60, students: 900,
    exam: 'NCHM JEE',
    courses: [
      ['B.Sc Hospitality and Hotel Administration', '3 Years', 763000, '10+2 any stream + NCHM JEE'],
      ['M.Sc Hospitality Administration', '2 Years', 320000, 'B.Sc HHA'],
      ['Diploma in Food Production', '1.5 Years', 150000, '10+2'],
    ],
    cutoffs: [['B.Sc HHA - General', 450], ['B.Sc HHA - OBC', 900]],
    cutoffLabel: 'NCHM JEE closing rank',
    departments: ['Food Production', 'Food & Beverage Service', 'Front Office', 'Housekeeping', 'Nutrition'],
    recruiters: ['Taj Hotels', 'ITC Hotels', 'Oberoi Group', 'Marriott', 'Hyatt', 'Accor'],
    hostelFee: 95000, hostels: 2,
  },
  {
    slug: 'spa-delhi', name: 'School of Planning and Architecture - [SPA]', shortName: 'SPA Delhi',
    establishedYear: 1941, universityType: 'Government', city: 'New Delhi', state: 'Delhi NCR',
    address: '4 Block-B, Indraprastha Estate, New Delhi - 110002', website: 'https://spa.ac.in',
    approvalsText: 'COA, MHRD', score: 10, rating: 3.8, reviewCount: 45, nirfRanking: 2,
    rankingText: '#2 NIRF Architecture',
    topCourseName: 'B.Arch', topCourseFee: 774000,
    averagePackage: '₹6 LPA', highestPackage: '₹14 LPA', campusAcres: 12, faculty: 110, students: 1300,
    exam: 'JEE Main Paper 2 + JoSAA',
    courses: [
      ['B.Arch', '5 Years', 774000, '10+2 PCM + JEE Main Paper 2'],
      ['B.Plan', '4 Years', 600000, '10+2 Maths + JEE Main Paper 2'],
      ['M.Arch', '2 Years', 250000, 'B.Arch + GATE'],
      ['M.Plan', '2 Years', 250000, 'B.Plan/B.Arch + GATE'],
    ],
    cutoffs: [['B.Arch - General', 160], ['B.Plan - General', 320]],
    departments: ['Architecture', 'Urban Planning', 'Landscape Architecture', 'Industrial Design', 'Conservation'],
    recruiters: ['CPWD', 'DDA', 'Morphogenesis', 'Studio Lotus', 'Jacobs', 'AECOM'],
    hostelFee: 40000, hostels: 2,
  },
  {
    slug: 'iit-bombay', name: 'IIT Bombay - Indian Institute of Technology [IITB]', shortName: 'IITB',
    establishedYear: 1958, universityType: 'Autonomous', city: 'Mumbai', state: 'Maharashtra',
    address: 'Powai, Mumbai - 400076', website: 'https://www.iitb.ac.in',
    approvalsText: 'AICTE', score: 10, rating: 4.6, reviewCount: 1587, nirfRanking: 3,
    rankingText: '#3 NIRF Engineering, QS World Top 150',
    topCourseName: 'B.Tech Computer Science and Engineering', topCourseFee: 1050000,
    averagePackage: '₹21.8 LPA', highestPackage: '₹3.7 CPA', campusAcres: 550, faculty: 700, students: 13000,
    exam: 'JEE Advanced + JoSAA counselling',
    courses: [
      ['B.Tech', '4 Years', 1050000, '10+2 PCM 75% + JEE Advanced'],
      ['M.Tech', '2 Years', 260000, 'B.Tech + GATE'],
      ['MBA (SJMSOM)', '2 Years', 1100000, 'Graduation + CAT'],
      ['M.Des', '2 Years', 300000, 'Graduation + CEED'],
    ],
    cutoffs: [['Computer Science and Engineering', 66], ['Electrical Engineering', 480], ['Mechanical Engineering', 1700], ['Aerospace Engineering', 2600]],
    departments: ['Computer Science & Engineering', 'Electrical Engineering', 'Mechanical Engineering', 'Aerospace Engineering', 'Chemical Engineering', 'Industrial Design Centre'],
    recruiters: ['Google', 'Apple', 'Jane Street', 'Microsoft', 'Samsung', 'Goldman Sachs'],
    hostelFee: 35000, hostels: 18,
  },
  {
    slug: 'aiims-delhi', name: 'AIIMS New Delhi - All India Institute of Medical Sciences', shortName: 'AIIMS',
    establishedYear: 1956, universityType: 'Government', city: 'New Delhi', state: 'Delhi NCR',
    address: 'Ansari Nagar, New Delhi - 110029', website: 'https://www.aiims.edu',
    approvalsText: 'NMC', score: 10, rating: 4.7, reviewCount: 412, nirfRanking: 1,
    rankingText: '#1 NIRF Medical',
    topCourseName: 'MBBS', topCourseFee: 7000,
    averagePackage: 'N/A (Residency)', highestPackage: 'N/A', campusAcres: 160, faculty: 900, students: 3500,
    exam: 'NEET UG + MCC counselling',
    courses: [
      ['MBBS', '5.5 Years', 7000, '10+2 PCB 50% + NEET UG'],
      ['B.Sc Nursing (Hons.)', '4 Years', 6000, '10+2 PCB + AIIMS Nursing exam'],
      ['MD / MS', '3 Years', 5000, 'MBBS + INI-CET'],
      ['DM / M.Ch', '3 Years', 5000, 'MD/MS + INI-SS'],
    ],
    cutoffs: [['MBBS - General', 50], ['MBBS - OBC', 250], ['MBBS - SC', 1500]],
    cutoffLabel: 'NEET UG AIR closing rank',
    departments: ['Anatomy', 'Physiology', 'Medicine', 'Surgery', 'Paediatrics', 'Cardiology', 'Neurology', 'Oncology'],
    recruiters: ['AIIMS (Residency)', 'Government Hospitals', 'Research Fellowships'],
    hostelFee: 3000, hostels: 10,
  },
  {
    slug: 'nlsiu-bangalore', name: 'National Law School of India University - [NLSIU]', shortName: 'NLSIU',
    establishedYear: 1987, universityType: 'Autonomous', city: 'Bengaluru', state: 'Karnataka',
    address: 'Nagarbhavi, Bengaluru - 560072', website: 'https://www.nls.ac.in',
    approvalsText: 'BCI, UGC', score: 10, rating: 4.5, reviewCount: 210, nirfRanking: 1,
    rankingText: '#1 NIRF Law',
    topCourseName: 'L.L.B {Hons.} (BA LLB)', topCourseFee: 1750000,
    averagePackage: '₹16 LPA', highestPackage: '₹22 LPA', campusAcres: 23, faculty: 70, students: 900,
    exam: 'CLAT',
    courses: [
      ['BA LLB (Hons.)', '5 Years', 1750000, '10+2 45% + CLAT UG'],
      ['LLM', '1 Year', 350000, 'LLB + CLAT PG'],
      ['Master of Public Policy', '2 Years', 600000, 'Graduation + NLSIU test'],
    ],
    cutoffs: [['BA LLB - General', 90], ['BA LLB - OBC', 600]],
    cutoffLabel: 'CLAT AIR closing rank',
    departments: ['Constitutional Law', 'Corporate Law', 'Criminal Law', 'International Law', 'Public Policy'],
    recruiters: ['Cyril Amarchand Mangaldas', 'AZB & Partners', 'Khaitan & Co', 'Trilegal', 'Shardul Amarchand Mangaldas'],
    hostelFee: 150000, hostels: 4,
  },
  {
    slug: 'bits-pilani', name: 'BITS Pilani - Birla Institute of Technology and Science', shortName: 'BITS',
    establishedYear: 1964, universityType: 'Deemed', city: 'Pilani', state: 'Rajasthan',
    address: 'Vidya Vihar, Pilani, Rajasthan - 333031', website: 'https://www.bits-pilani.ac.in',
    approvalsText: 'UGC, NAAC A++', score: 9.8, rating: 4.6, reviewCount: 1126, nirfRanking: 20,
    rankingText: '#20 NIRF Engineering',
    topCourseName: 'B.E Computer Science', topCourseFee: 2200000,
    averagePackage: '₹18.5 LPA', highestPackage: '₹1.33 CPA', campusAcres: 328, faculty: 400, students: 5000,
    exam: 'BITSAT',
    courses: [
      ['B.E (CSE, EEE, ME, Chemical, Civil)', '4 Years', 2200000, '10+2 PCM 75% + BITSAT'],
      ['M.Sc (Integrated)', '5 Years', 2600000, '10+2 PCM + BITSAT'],
      ['M.E', '2 Years', 550000, 'B.E + GATE/BITS HD'],
      ['MBA', '2 Years', 1000000, 'Graduation + CAT/GMAT'],
    ],
    cutoffs: [['B.E Computer Science', 330], ['B.E Electronics & Communication', 300], ['B.E Mechanical', 260]],
    cutoffLabel: 'BITSAT score (out of 390)',
    departments: ['Computer Science', 'Electrical & Electronics', 'Mechanical', 'Chemical', 'Pharmacy', 'Economics & Finance'],
    recruiters: ['Google', 'Microsoft', 'Oracle', 'Adobe', 'Goldman Sachs', 'Uber'],
    hostelFee: 60000, hostels: 15,
  },
  {
    slug: 'vit-vellore', name: 'VIT Vellore - Vellore Institute of Technology', shortName: 'VIT',
    establishedYear: 1984, universityType: 'Deemed', city: 'Vellore', state: 'Tamil Nadu',
    address: 'Katpadi, Vellore, Tamil Nadu - 632014', website: 'https://vit.ac.in',
    approvalsText: 'UGC, NAAC A++', score: 9.5, rating: 4.3, reviewCount: 2310, nirfRanking: 11,
    rankingText: '#11 NIRF Engineering',
    topCourseName: 'B.Tech Computer Science and Engineering', topCourseFee: 795000,
    averagePackage: '₹9.2 LPA', highestPackage: '₹1.02 CPA', campusAcres: 372, faculty: 2200, students: 35000,
    exam: 'VITEEE',
    courses: [
      ['B.Tech', '4 Years', 795000, '10+2 PCM 60% + VITEEE'],
      ['M.Tech', '2 Years', 360000, 'B.Tech + GATE/VITMEE'],
      ['MBA', '2 Years', 900000, 'Graduation + CAT/MAT/XAT'],
      ['MCA', '2 Years', 320000, 'BCA/B.Sc + VITMEE'],
    ],
    cutoffs: [['B.Tech CSE', 5000], ['B.Tech ECE', 12000], ['B.Tech Mechanical', 25000]],
    cutoffLabel: 'VITEEE rank (Category 1)',
    departments: ['Computer Science', 'Electronics', 'Mechanical', 'Biotechnology', 'Business School', 'Law School'],
    recruiters: ['Microsoft', 'Amazon', 'Cognizant', 'TCS', 'Accenture', 'PayPal'],
    hostelFee: 140000, hostels: 20,
  },
  {
    slug: 'christ-university-bangalore', name: 'Christ University - [CU] Bangalore', shortName: 'Christ',
    establishedYear: 1969, universityType: 'Deemed', city: 'Bengaluru', state: 'Karnataka',
    address: 'Hosur Road, Bengaluru - 560029', website: 'https://christuniversity.in',
    approvalsText: 'UGC, NAAC A+', score: 9.2, rating: 4.2, reviewCount: 1840, nirfRanking: 60,
    rankingText: '#60 NIRF University',
    topCourseName: 'BBA', topCourseFee: 750000,
    averagePackage: '₹6 LPA', highestPackage: '₹30 LPA', campusAcres: 25, faculty: 950, students: 25000,
    exam: 'Christ University Entrance Test + Skill Assessment + Interview',
    courses: [
      ['BBA', '3 Years', 750000, '10+2 any stream'],
      ['B.Com', '3 Years', 600000, '10+2 any stream'],
      ['BA Psychology', '3 Years', 550000, '10+2 any stream'],
      ['MBA', '2 Years', 900000, 'Graduation + CAT/XAT/CMAT/GMAT'],
    ],
    cutoffs: [['BBA', 70], ['B.Com', 72]],
    cutoffLabel: 'Minimum 12th %',
    departments: ['Commerce', 'Management', 'Psychology', 'Media Studies', 'Law', 'Engineering'],
    recruiters: ['Deloitte', 'EY', 'KPMG', 'Amazon', 'Goldman Sachs', 'HSBC'],
    hostelFee: 180000, hostels: 4,
  },
];

// ---------------------------------------------------------------------------
// Section generators (output is the simple text format the site renders:
// "## Heading", "- bullet", "| table | row |", "**bold**")
// ---------------------------------------------------------------------------
const table = (head, rows) => [
  `| ${head.join(' | ')} |`,
  ...rows.map((r) => `| ${r.join(' | ')} |`),
].join('\n');

function buildSections(c) {
  const short = c.shortName;
  const cutLabel = c.cutoffLabel || 'JEE closing rank (General, 2025)';

  return {
    info: [
      `## ${short} Highlights`,
      table(['Particulars', 'Details'], [
        ['Established', c.establishedYear],
        ['Institute type', c.universityType],
        ['Approvals', c.approvalsText],
        ['Location', `${c.city}, ${c.state}`],
        ['Campus size', `${c.campusAcres} acres`],
        ['Admission through', c.exam],
        ['Top course', `${c.topCourseName} (${inr(c.topCourseFee)})`],
        ['Average package', c.averagePackage],
        ['Ranking', c.rankingText],
      ]),
      `## Why choose ${short}?`,
      `- Recognised by **${c.approvalsText}** with a strong academic legacy since ${c.establishedYear}.`,
      `- ${c.faculty}+ faculty members and around ${c.students.toLocaleString('en-IN')} students on campus.`,
      `- Top recruiters include ${c.recruiters.slice(0, 4).join(', ')}.`,
      `- ${c.hostels} hostels with mess, Wi-Fi, sports and medical facilities.`,
    ].join('\n\n'),

    courses: [
      `## ${short} Courses & Fees 2027`,
      table(['Course', 'Duration', 'Total Fees', 'Eligibility'], c.courses.map(([n, d, f, e]) => [n, d, f ? inr(f) : 'Stipend / Nil', e])),
      'Fees shown are approximate total tuition for the full programme and may change every year.',
    ].join('\n\n'),

    admission: [
      `## ${short} Admission 2027`,
      `Admission to ${short} is through **${c.exam}**. Candidates must meet the minimum eligibility for their programme.`,
      '## How to apply',
      '- Register on the official admission/counselling portal.',
      '- Fill the application form and upload documents (10th, 12th, ID proof, category certificate).',
      '- Appear for the entrance exam and check your result.',
      '- Take part in counselling / interview rounds and accept your seat.',
      '- Pay the seat acceptance fee and report for document verification.',
      '## Important dates (tentative)',
      table(['Event', 'Date'], [
        ['Application starts', 'Dec 2026'],
        ['Entrance exam', 'Jan – May 2027'],
        ['Results', 'May – June 2027'],
        ['Counselling / Interviews', 'June – July 2027'],
        ['Classes begin', 'Aug 2027'],
      ]),
    ].join('\n\n'),

    placement: [
      `## ${short} Placements 2026`,
      table(['Particulars', 'Statistics'], [
        ['Average package', c.averagePackage],
        ['Highest package', c.highestPackage],
        ['Students placed', '85%+'],
        ['Companies visited', '250+'],
      ]),
      '## Top recruiters',
      ...c.recruiters.map((r) => `- ${r}`),
    ].join('\n\n'),

    cutoff: [
      `## ${short} Cutoff 2025`,
      `Closing values for the last round. Cutoff basis: **${cutLabel}**.`,
      table(['Course / Category', 'Closing value'], c.cutoffs.map(([k, v]) => [k, v.toLocaleString('en-IN')])),
      'Cutoffs change every year depending on applicants, seats and exam difficulty.',
    ].join('\n\n'),

    department: [
      `## Departments at ${short}`,
      ...c.departments.map((d) => `- ${d}`),
    ].join('\n\n'),

    ranking: [
      `## ${short} Ranking`,
      table(['Ranking body', 'Year', 'Rank'], [
        ['NIRF', '2025', c.nirfRanking ? `#${c.nirfRanking}` : 'Not ranked'],
        ['India Today', '2025', c.nirfRanking ? `#${Math.max(1, c.nirfRanking + 1)}` : 'Top 5'],
        ['Outlook', '2025', c.nirfRanking ? `#${Math.max(1, c.nirfRanking)}` : 'Top 5'],
      ]),
      c.rankingText,
    ].join('\n\n'),

    scholarship: [
      `## Scholarships at ${short}`,
      '- Merit-cum-means scholarship (family income below ₹5 LPA) – tuition waiver up to 100%.',
      '- Central and state government scholarships for SC/ST/OBC/EWS students.',
      '- Institute merit scholarships for top performers each semester.',
      '- Corporate and alumni-funded scholarships.',
      'Apply through the institute portal and the National Scholarship Portal (scholarships.gov.in).',
    ].join('\n\n'),

    faculty: [
      `## ${short} Faculty`,
      `${short} has **${c.faculty}+ faculty members**, most holding a Ph.D from leading Indian and international universities. The student–faculty ratio is roughly 1:${Math.max(8, Math.round(c.students / c.faculty))}.`,
      '- Regular research publications and funded projects',
      '- Visiting faculty from industry and foreign universities',
    ].join('\n\n'),

    news: [
      `## Latest news about ${short}`,
      'Stay tuned for official announcements on admissions, results, placements and campus events. The admin team updates this section regularly.',
    ].join('\n\n'),

    hostel: [
      `## ${short} Hostel`,
      `${short} has **${c.hostels} hostels** for boys and girls with furnished rooms, mess, Wi-Fi, laundry, gym and 24x7 security.`,
      table(['Particulars', 'Details'], [
        ['Hostel fee (per year, approx.)', c.hostelFee ? inr(c.hostelFee) : 'Included in programme fee'],
        ['Room type', 'Single / Double sharing'],
        ['Mess', 'Veg & Non-veg'],
      ]),
    ].join('\n\n'),

    qna: [
      `## Frequently asked questions`,
      `### What is the admission process at ${short}?`,
      `Admission is through ${c.exam}.`,
      `### What is the fee for ${c.topCourseName}?`,
      `The approximate total fee is ${inr(c.topCourseFee)}.`,
      `### What is the average placement package?`,
      `The average package is around ${c.averagePackage}.`,
      `### Does ${short} provide hostel facilities?`,
      `Yes, ${short} has ${c.hostels} hostels on campus.`,
    ].join('\n\n'),

    community: [
      `## ${short} Student Community`,
      'Connect with current students and alumni, ask questions about campus life, clubs, fests and placements.',
      '- Technical & cultural clubs',
      '- Annual fests and sports meets',
      '- Active alumni network',
    ].join('\n\n'),

    profile: [
      `## ${short} Profile`,
      table(['Particulars', 'Details'], [
        ['Full name', c.name],
        ['Address', c.address],
        ['Website', c.website],
        ['Established', c.establishedYear],
        ['Type', c.universityType],
        ['Approvals', c.approvalsText],
      ]),
    ].join('\n\n'),
  };
}

function buildUpdates(c) {
  return [
    { date: '2026-11-17', text: `${c.shortName} admission 2027 notification expected soon. Admission through ${c.exam}.`, link: '' },
    { date: '2026-11-10', text: `${c.shortName} placement season 2026-27 has started; average package so far ${c.averagePackage}.`, link: '' },
    { date: '2026-10-31', text: `${c.shortName} scholarship applications for the 2026-27 session are open on the institute portal.`, link: '' },
    { date: '2026-10-19', text: `${c.shortName} released the academic calendar for the even semester.`, link: '' },
  ];
}

async function run() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    await addMissingColumns(sequelize);

    let created = 0;
    let updated = 0;

    for (const [i, c] of COLLEGES.entries()) {
      const {
        campusAcres, faculty, students, exam, courses, cutoffs, cutoffLabel,
        departments, recruiters, hostelFee, hostels, ...base
      } = c;

      const data = {
        ...base,
        country: 'India',
        bannerUrl: IMG(PHOTOS[i % PHOTOS.length]),
        galleryImages: [0, 1, 2, 3, 4, 5].map((k) => IMG(PHOTOS[(i + k) % PHOTOS.length], 600)),
        overview: `${c.name} is a leading ${c.universityType.toLowerCase()} institution in ${c.city}, ${c.state}, established in ${c.establishedYear}. It is approved by ${c.approvalsText} and is known for ${c.topCourseName}. Admission is through ${c.exam}. ${c.rankingText}.`,
        sections: buildSections(c),
        latestUpdates: buildUpdates(c),
        isFeatured: true,
        isVerified: true,
        displayOrder: i + 1,
        status: 'active',
      };

      const existing = await College.findOne({ where: { slug: c.slug } });
      if (existing) {
        await existing.update(data); // keeps existing logoUrl, id and relations
        updated++;
      } else {
        await College.create(data);
        created++;
      }
    }

    console.log(`✅ Demo colleges seeded: ${created} created, ${updated} updated.`);
    process.exit(0);
  } catch (err) {
    console.error('❌ seedColleges failed:', err);
    process.exit(1);
  }
}

run();
