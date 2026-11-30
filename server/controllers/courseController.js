import { Course, Category, Specialization, CollegeCourse, College } from '../models/index.js';
import { Op } from 'sequelize';

export const getCategories = async (req, res) => {
  try {
    const categories = await Category.findAll({
      include: [{ model: Course, as: 'courses', attributes: ['id', 'name', 'slug', 'level'] }]
    });
    return res.json({ success: true, categories });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch categories', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const getCourses = async (req, res) => {
  try {
    const { category, search, level, isPopular } = req.query;
    const where = {};
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { code: { [Op.like]: `%${search}%` } }
      ];
    }
    if (level) where.level = level;
    if (isPopular !== undefined) where.isPopular = isPopular === 'true';

    const courses = await Course.findAll({
      where,
      include: [
        { model: Category, as: 'category' },
        { model: Specialization, as: 'specializations' }
      ]
    });
    return res.json({ success: true, count: courses.length, courses });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch courses', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const getCourseBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const course = await Course.findOne({
      where: { slug },
      include: [
        { model: Category, as: 'category' },
        { model: Specialization, as: 'specializations' },
        {
          model: CollegeCourse,
          as: 'collegeOfferings',
          include: [{ model: College, as: 'college' }]
        }
      ]
    });

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    return res.json({ success: true, course });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch course', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const createCourse = async (req, res) => {
  try {
    const data = req.body;
    if (!data.slug) {
      data.slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    const course = await Course.create(data);
    return res.status(201).json({ success: true, course });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create course', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const course = await Course.findByPk(id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }
    await course.update(req.body);
    return res.json({ success: true, course });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update course', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const course = await Course.findByPk(id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }
    await course.destroy();
    return res.json({ success: true, message: 'Course deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete course', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// ---- Program Finder: programs (a course offered by a college) grouped by who they are for ----------
// group: pg | ug | certificate | executive | doctorate
const PROGRAM_GROUPS = {
  ug: { level: ['UG'] },
  pg: { level: ['PG'], excludeExecutive: true },
  certificate: { level: ['Certificate', 'Diploma'] },
  executive: { nameLike: 'Executive' },
  doctorate: { level: ['PhD'] },
};

export const getPrograms = async (req, res) => {
  try {
    const q = (v) => (typeof v === 'string' ? v : '');
    const group = PROGRAM_GROUPS[q(req.query.group)] ? q(req.query.group) : 'pg';
    const def = PROGRAM_GROUPS[group];
    const limit = Math.min(Math.max(parseInt(q(req.query.limit), 10) || 6, 1), 24);
    const offset = Math.max(parseInt(q(req.query.offset), 10) || 0, 0);

    const courseWhere = {};
    if (def.level) courseWhere.level = def.level;
    if (def.nameLike) courseWhere.name = { [Op.like]: `${def.nameLike}%` };
    if (def.excludeExecutive) courseWhere.name = { [Op.notLike]: 'Executive%' };

    const where = {};
    const mode = q(req.query.mode).split(',').filter(Boolean);
    if (mode.length) where.mode = mode;

    const { count, rows } = await CollegeCourse.findAndCountAll({
      where,
      include: [
        { model: Course, as: 'course', where: courseWhere, attributes: ['id', 'name', 'slug', 'level'] },
        { model: College, as: 'college', where: { status: 'active' }, attributes: ['id', 'name', 'shortName', 'slug', 'logoUrl', 'city', 'state', 'rating', 'universityType'] },
      ],
      order: [[{ model: College, as: 'college' }, 'rating', 'DESC'], ['id', 'ASC']],
      limit, offset,
    });

    return res.json({
      success: true,
      total: count,
      programs: rows.map((r) => ({
        id: r.id, name: r.course.name, level: r.course.level, courseSlug: r.course.slug,
        duration: r.duration, mode: r.mode, totalFee: Number(r.totalFee) || 0, college: r.college,
      })),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch programs' });
  }
};
