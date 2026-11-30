import { Op } from 'sequelize';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../middleware/auth.js';
import { College, Course, CollegeCourse, ApprovalBody, CollegeApproval, Review, Category, Application, Student, StudentFeeLedger } from '../models/index.js';

// /colleges is a public route, so verify the optional token here.
const getRequestUser = (req) => {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.cookies?.accessToken;
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
};

const isAdminRequest = (req) => {
  const decoded = getRequestUser(req);
  return !!decoded && ['admin', 'super_admin'].includes(decoded.role);
};

const SORTABLE_FIELDS = ['rating', 'score', 'displayOrder', 'name', 'nirfRanking', 'establishedYear', 'createdAt', 'topCourseFee'];

const toSlug = (s) => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Strip fields clients must never set directly.
const cleanCollegePayload = (body) => {
  const { id, createdAt, updatedAt, collegeCourses, collegeReviews, ApprovalBodies, ...data } = body || {};
  if (data.slug) data.slug = toSlug(data.slug);
  return data;
};

// Query strings can arrive as arrays/objects (?state[$ne]=x). Only plain strings are accepted.
const plainQuery = (query) => Object.fromEntries(
  Object.entries(query || {}).flatMap(([k, v]) => {
    if (typeof v === 'string') return [[k, v]];
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return [[k, v.join(',')]];
    return [];
  })
);

export const getColleges = async (req, res) => {
  try {
    const {
      search, 
      category, 
      state, 
      city, 
      universityType, 
      isFeatured, 
      limit = 20, 
      offset = 0,
      sortBy = 'rating',
      order = 'DESC',
      // advanced filters
      level, minFee, maxFee, duration, mode, minNirf, maxNirf, minRating, approval
    } = plainQuery(req.query);

    // Admins (logged in via the dashboard) may list hidden colleges too.
    const requestUser = getRequestUser(req);
    const isAdmin = !!requestUser && ['admin', 'super_admin'].includes(requestUser.role);
    const whereClause = isAdmin && req.query.includeInactive === 'true' ? {} : { status: 'active' };

    // College reps (tenant-scoped) only ever see their own institution.
    if (requestUser?.role === 'college_rep' && requestUser.tenantId) {
      whereClause.id = requestUser.tenantId;
    }

    if (search) {
      whereClause[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { city: { [Op.like]: `%${search}%` } },
        { state: { [Op.like]: `%${search}%` } },
        { shortName: { [Op.like]: `%${search}%` } }
      ];
    }

    // Comma-separated lists are allowed for the simple college-level filters.
    const csv = (v) => String(v).split(',').map((s) => s.trim()).filter(Boolean);
    if (state) whereClause.state = csv(state).length > 1 ? { [Op.in]: csv(state) } : state;
    if (city) whereClause.city = city;
    if (universityType) {
      const types = csv(universityType);
      whereClause.universityType = types.length > 1 ? { [Op.in]: types } : universityType;
    }
    if (isFeatured !== undefined) whereClause.isFeatured = isFeatured === 'true';

    const nirfLo = Number(minNirf);
    const nirfHi = Number(maxNirf);
    if (Number.isFinite(nirfLo) || Number.isFinite(nirfHi)) {
      whereClause.nirfRanking = {
        ...(minNirf !== undefined && Number.isFinite(nirfLo) ? { [Op.gte]: nirfLo } : {}),
        ...(maxNirf !== undefined && Number.isFinite(nirfHi) ? { [Op.lte]: nirfHi } : {}),
      };
      if (!Object.getOwnPropertySymbols(whereClause.nirfRanking).length) delete whereClause.nirfRanking;
    }
    if (minRating !== undefined && Number.isFinite(Number(minRating))) whereClause.rating = { [Op.gte]: Number(minRating) };
    if (approval) {
      const parts = csv(approval).map((a) => ({ approvalsText: { [Op.like]: `%${a}%` } }));
      whereClause[Op.and] = [...(whereClause[Op.and] || []), { [Op.and]: parts }];
    }

    // Course-level filters (course name, level, fee, duration, mode): find the matching colleges first,
    // while the main query still loads each college's full course list.
    const ccWhere = {};
    const courseWhere = {};
    if (category) courseWhere.name = { [Op.like]: `%${category}%` };
    if (level) courseWhere.level = csv(level);
    const feeLo = Number(minFee);
    const feeHi = Number(maxFee);
    if (minFee !== undefined && Number.isFinite(feeLo)) ccWhere.totalFee = { ...(ccWhere.totalFee || {}), [Op.gte]: feeLo };
    if (maxFee !== undefined && Number.isFinite(feeHi)) ccWhere.totalFee = { ...(ccWhere.totalFee || {}), [Op.lte]: feeHi };
    if (duration && Number.isFinite(Number(duration))) ccWhere.duration = { [Op.like]: `${Number(duration)} %` };
    if (mode) ccWhere.mode = csv(mode);

    if (Object.keys(ccWhere).length || Object.keys(courseWhere).length) {
      const matches = await CollegeCourse.findAll({
        attributes: ['collegeId'],
        where: ccWhere,
        include: [{ model: Course, as: 'course', attributes: [], where: courseWhere, required: Object.keys(courseWhere).length > 0 }],
        raw: true,
      });
      const ids = [...new Set(matches.map((m) => m.collegeId))];
      const existing = whereClause.id;   // tenant restriction for college reps
      whereClause.id = existing ? { [Op.and]: [existing, { [Op.in]: ids.length ? ids : [0] }] } : { [Op.in]: ids.length ? ids : [0] };
    }

    const includeOptions = [
      {
        model: CollegeCourse,
        as: 'collegeCourses',
        include: [{ model: Course, as: 'course' }]
      },
      {
        model: ApprovalBody,
        through: { attributes: ['grade', 'validTill'] }
      }
    ];

    const sortColumn = SORTABLE_FIELDS.includes(sortBy) ? sortBy : 'rating';
    const sortDir = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    // displayOrder: admin-set positions (1, 2, 3…) first; unset (0/null) after, by rating.
    const orderClause = sortColumn === 'displayOrder'
      ? [
          [College.sequelize.literal('(CASE WHEN `College`.`displayOrder` > 0 THEN 0 ELSE 1 END)'), 'ASC'],
          ['displayOrder', 'ASC'],
          ['rating', 'DESC']
        ]
      : [[sortColumn, sortDir]];

    const { count, rows } = await College.findAndCountAll({
      where: whereClause,
      // Detail-page content is heavy; listings only need card fields.
      attributes: { exclude: ['sections', 'latestUpdates', 'galleryImages', 'admissionProcess'] },
      include: includeOptions,
      limit: Math.min(parseInt(limit) || 20, 100),
      offset: parseInt(offset) || 0,
      order: orderClause,
      distinct: true
    });

    return res.json({
      success: true,
      total: count,
      colleges: rows
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch colleges', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const getCollegeBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const college = await College.findOne({
      where: { slug },
      include: [
        {
          model: CollegeCourse,
          as: 'collegeCourses',
          include: [{ model: Course, as: 'course' }]
        },
        {
          model: ApprovalBody,
          through: { attributes: ['grade', 'validTill'] }
        },
        {
          model: Review,
          as: 'collegeReviews',
          required: false,
          where: { status: 'Approved' }
        }
      ]
    });

    if (!college || (college.status !== 'active' && !isAdminRequest(req))) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }

    return res.json({
      success: true,
      college
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch college details', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const compareColleges = async (req, res) => {
  try {
    const { ids } = req.query; // comma-separated ids e.g. "1,2,3"
    if (!ids) {
      return res.status(400).json({ success: false, message: 'Provide comma-separated college IDs or slugs to compare' });
    }

    const idList = ids.split(',').map(s => s.trim()).filter(Boolean);

    const colleges = await College.findAll({
      where: {
        [Op.or]: [
          { id: { [Op.in]: idList.filter(x => !isNaN(x)).map(Number) } },
          { slug: { [Op.in]: idList } }
        ]
      },
      include: [
        {
          model: CollegeCourse,
          as: 'collegeCourses',
          include: [{ model: Course, as: 'course' }]
        },
        {
          model: ApprovalBody,
          through: { attributes: ['grade', 'validTill'] }
        },
        {
          model: Review,
          as: 'collegeReviews',
          required: false,
          where: { status: 'Approved' }
        }
      ],
      order: [[{ model: Review, as: 'collegeReviews' }, 'rating', 'DESC']]
    });

    // Keep the response small: only the top 2 reviews per college are needed for comparison.
    const trimmed = colleges.map((c) => {
      const json = c.toJSON();
      json.collegeReviews = (json.collegeReviews || []).slice(0, 2);
      return json;
    });

    return res.json({
      success: true,
      count: trimmed.length,
      colleges: trimmed
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Comparison error', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Real dashboard metrics for the College Rep portal (tenant-isolated).
export const getCollegeRepStats = async (req, res) => {
  try {
    const collegeId = req.user.role === 'college_rep' ? req.user.tenantId : Number(req.params.collegeId);
    if (!collegeId) {
      return res.status(400).json({ success: false, message: 'No college is linked to this account' });
    }

    const college = await College.findByPk(collegeId, {
      attributes: ['id', 'name', 'slug', 'city', 'state', 'logoUrl'],
      include: [{ model: CollegeCourse, as: 'collegeCourses', include: [{ model: Course, as: 'course' }] }]
    });
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }

    const [applications, enrolledStudents, ledgers] = await Promise.all([
      Application.findAll({ where: { collegeId } }),
      Student.count({ where: { collegeId, status: 'Active' } }),
      StudentFeeLedger.findAll({
        include: [{ model: Student, as: 'student', where: { collegeId }, attributes: [] }]
      })
    ]);

    const totalReceivable = ledgers.reduce((sum, l) => sum + Number(l.totalAmount || 0), 0);
    const totalCollected = ledgers.reduce((sum, l) => sum + Number(l.paidAmount || 0), 0);
    const feeCollectionRate = totalReceivable > 0 ? Math.round((totalCollected / totalReceivable) * 100) : 0;

    const applicationsByStatus = applications.reduce((acc, a) => {
      acc[a.status] = (acc[a.status] || 0) + 1;
      return acc;
    }, {});

    return res.json({
      success: true,
      college,
      activeApplications: applications.filter((a) => !['Rejected', 'Enrolled'].includes(a.status)).length,
      totalApplications: applications.length,
      enrolledStudents,
      totalCourses: college.collegeCourses?.length || 0,
      feeCollectionRate,
      applicationsByStatus
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch college stats', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const createCollege = async (req, res) => {
  try {
    const data = cleanCollegePayload(req.body);
    if (!data.name || !data.city || !data.state) {
      return res.status(400).json({ success: false, message: 'Name, city and state are required' });
    }
    if (!data.slug) data.slug = toSlug(data.name);
    if (await College.findOne({ where: { slug: data.slug } })) {
      return res.status(409).json({ success: false, message: `Slug "${data.slug}" is already used by another college` });
    }
    const college = await College.create(data);
    return res.status(201).json({ success: true, college });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create college', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const updateCollege = async (req, res) => {
  try {
    const { id } = req.params;
    // College reps may only edit their own institution.
    if (req.user.role === 'college_rep' && Number(req.user.tenantId) !== Number(id)) {
      return res.status(403).json({ success: false, message: 'You can only edit your own college' });
    }
    const college = await College.findByPk(id);
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }
    const data = cleanCollegePayload(req.body);
    if (data.slug && data.slug !== college.slug && await College.findOne({ where: { slug: data.slug } })) {
      return res.status(409).json({ success: false, message: `Slug "${data.slug}" is already used by another college` });
    }
    await college.update(data);
    return res.json({ success: true, college });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update college', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const deleteCollege = async (req, res) => {
  try {
    const { id } = req.params;
    const college = await College.findByPk(id);
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }
    await college.destroy();
    return res.json({ success: true, message: 'College deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete college', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
