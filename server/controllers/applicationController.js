import { Op } from 'sequelize';
import { Application, College, Course, User } from '../models/index.js';
import { advanceApplication } from './admissionController.js';
import { ALL_STAGES, STATUS_TO_STAGE } from '../services/applicationFlow.js';

const notDraft = { isDraft: { [Op.or]: [false, null] } };

// Starts (or resumes) a DRAFT application. It becomes a real application on POST /applications/:id/submit.
export const createApplication = async (req, res) => {
  try {
    const { collegeId, courseId } = req.body;
    if (!collegeId) {
      return res.status(400).json({ success: false, message: 'College is required' });
    }
    const college = await College.findByPk(collegeId);
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }

    const existing = await Application.findOne({
      where: { studentUserId: req.user.id, collegeId, isDraft: true },
      order: [['updatedAt', 'DESC']],
    });
    if (existing) {
      if (courseId && Number(existing.courseId) !== Number(courseId)) await existing.update({ courseId });
      return res.json({ success: true, application: existing, resumed: true });
    }

    const user = await User.findByPk(req.user.id);
    const application = await Application.create({
      applicationNumber: `TMP${Date.now()}${Math.floor(Math.random() * 1000)}`,
      studentUserId: req.user.id,
      collegeId,
      courseId: courseId || null,
      status: 'Submitted',
      stage: 'Draft',
      isDraft: true,
      currentStep: 1,
      personalDetails: { fullName: user?.fullName || '', mobile: user?.phone || '', email: user?.email || '', country: 'India' },
      documents: {},
      timeline: [],
    });
    // Human-friendly number: EDU-<year>-<zero padded id>
    await application.update({ applicationNumber: `EDU-${new Date().getFullYear()}-${String(application.id).padStart(6, '0')}` });

    return res.status(201).json({ success: true, application });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to start application' });
  }
};

export const getMyApplications = async (req, res) => {
  try {
    const applications = await Application.findAll({
      where: { studentUserId: req.user.id },
      attributes: { exclude: ['personalDetails', 'academicDetails', 'documents'] },
      include: [
        { model: College, as: 'college', attributes: ['id', 'name', 'slug', 'city', 'logoUrl'] },
        { model: Course, as: 'course', attributes: ['id', 'name', 'level'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    return res.json({ success: true, applications });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
  }
};

export const getAllApplications = async (req, res) => {
  try {
    const where = { ...notDraft };
    // College reps only see applications for their own tenant college
    if (req.user.role === 'college_rep' && req.user.tenantId) {
      where.collegeId = req.user.tenantId;
    }
    const applications = await Application.findAll({
      where,
      attributes: { exclude: ['personalDetails', 'academicDetails', 'documents', 'offer', 'timeline'] },
      include: [
        { model: College, as: 'college', attributes: ['id', 'name', 'slug', 'city'] },
        { model: Course, as: 'course', attributes: ['id', 'name', 'level'] },
        { model: User, as: 'applicant', attributes: ['id', 'fullName', 'email', 'phone'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    return res.json({ success: true, applications });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
  }
};

// Accepts either a legacy `status` (what the current admin dashboard sends) or a new-style `stage`.
export const updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, stage, remarks } = req.body;
    const application = await Application.findByPk(id, { include: [{ model: College, as: 'college' }, { model: Course, as: 'course' }] });
    if (!application || application.isDraft) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (req.user.role === 'college_rep' && Number(req.user.tenantId) !== Number(application.collegeId)) {
      return res.status(403).json({ success: false, message: 'You can only manage applications for your own college' });
    }

    const nextStage = stage || STATUS_TO_STAGE[status];
    if (!nextStage || (nextStage !== 'Rejected' && !ALL_STAGES.includes(nextStage))) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    await advanceApplication(application, nextStage, { remarks: remarks ?? application.remarks });
    return res.json({ success: true, application });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update application' });
  }
};
