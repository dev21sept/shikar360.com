import { Op } from 'sequelize';
import { Lead, LeadActivity, User, Course, College, UserRole, Role, AccessProfile } from '../models/index.js';
import { hasPermission } from '../middleware/auth.js';

const LEAD_STATUSES = ['New', 'Contacted', 'In Counselling', 'Converted', 'Dropped'];
const ACTIVITY_TYPES = ['Call', 'Email', 'SMS', 'WhatsApp', 'Note', 'StatusChange'];

// Without the 'leads.view_all' permission a person can only work on leads assigned to them.
const canTouchLead = (req, lead) => hasPermission(req, 'leads.view_all') || lead.assignedCounsellorId === req.user.id;

export const createLead = async (req, res) => {
  try {
    const { fullName, email, phone, city, state, preferredCourseId, preferredCollegeId, source, notes, partnerReferralCode } = req.body;
    if (!fullName || !phone) {
      return res.status(400).json({ success: false, message: 'Full name and phone are required' });
    }

    const lead = await Lead.create({
      fullName,
      email,
      phone,
      city,
      state,
      preferredCourseId,
      preferredCollegeId,
      source: source || 'Website Enquiry',
      notes,
      partnerReferralCode: partnerReferralCode || null
    });

    // Create initial activity log
    await LeadActivity.create({
      leadId: lead.id,
      type: 'Note',
      remarks: `Lead created from source: ${source || 'Website Enquiry'}`
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you! Our education counsellor will contact you shortly.',
      lead
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to submit enquiry', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const getLeads = async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const counsellorId = Number(req.query.counsellorId) || 0;
    const where = {};
    if (LEAD_STATUSES.includes(status)) where.status = status;
    if (counsellorId) where.assignedCounsellorId = counsellorId;

    // Callers (no 'leads.view_all') only ever see the leads assigned to them.
    if (!hasPermission(req, 'leads.view_all')) {
      where.assignedCounsellorId = req.user.id;
    }

    const leads = await Lead.findAll({
      where,
      include: [
        { model: User, as: 'counsellor', attributes: ['id', 'fullName', 'email', 'phone'] },
        { model: Course, as: 'preferredCourse', attributes: ['id', 'name', 'code'] },
        { model: College, as: 'preferredCollege', attributes: ['id', 'name', 'city'] },
        { model: LeadActivity, as: 'activities', limit: 5, order: [['createdAt', 'DESC']] }
      ],
      order: [['createdAt', 'DESC']]
    });

    return res.json({ success: true, count: leads.length, leads });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch leads', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const updateLeadStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;
    if (!LEAD_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const lead = await Lead.findByPk(id);
    if (!lead || !canTouchLead(req, lead)) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    const oldStatus = lead.status;
    lead.status = status;
    await lead.save();

    await LeadActivity.create({
      leadId: lead.id,
      counsellorId: req.user?.id || null,
      type: 'StatusChange',
      remarks: `Status changed from ${oldStatus} to ${status}. ${remarks || ''}`
    });

    return res.json({ success: true, lead });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update lead', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Bulk-assign a batch of leads to one counsellor/agent in one go
// (e.g. "today's 50 to Rahul, next 50 to Priya").
export const bulkAssignLeads = async (req, res) => {
  try {
    const { leadIds, counsellorId } = req.body;
    if (!Array.isArray(leadIds) || !leadIds.length || !counsellorId) {
      return res.status(400).json({ success: false, message: 'leadIds[] and counsellorId are required' });
    }

    const counsellor = await User.findByPk(counsellorId);
    if (!counsellor) {
      return res.status(404).json({ success: false, message: 'Counsellor/agent not found' });
    }

    await Lead.update({ assignedCounsellorId: counsellorId }, { where: { id: leadIds } });

    await LeadActivity.bulkCreate(
      leadIds.map((id) => ({
        leadId: id,
        counsellorId: req.user?.id || null,
        type: 'Note',
        remarks: `Lead assigned to ${counsellor.fullName} (bulk assignment)`
      }))
    );

    return res.json({ success: true, message: `${leadIds.length} lead(s) assigned to ${counsellor.fullName}`, counsellorId, leadIds });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to assign leads', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Bulk-import leads from a CSV sheet (e.g. a batch of 50 student enquiries collected offline).
// Duplicate phone numbers are skipped so re-uploading the same sheet is safe.
export const importLeads = async (req, res) => {
  try {
    const { leads } = req.body;
    if (!Array.isArray(leads) || !leads.length) {
      return res.status(400).json({ success: false, message: 'Provide a non-empty leads[] array' });
    }

    let created = 0;
    let skipped = 0;
    const errors = [];

    for (const raw of leads) {
      const fullName = String(raw.fullName || raw.name || '').trim();
      const phone = String(raw.phone || '').replace(/\D/g, '').slice(-10);

      if (!fullName || phone.length !== 10) {
        skipped++;
        errors.push(`Skipped "${raw.fullName || raw.phone || 'row'}": name and a valid 10-digit phone are required`);
        continue;
      }

      const exists = await Lead.findOne({ where: { phone } });
      if (exists) {
        skipped++;
        errors.push(`Skipped ${fullName} (${phone}): already exists`);
        continue;
      }

      const lead = await Lead.create({
        fullName,
        email: raw.email || null,
        phone,
        city: raw.city || null,
        state: raw.state || null,
        source: raw.source || 'Bulk Import',
        notes: raw.notes || null
      });

      await LeadActivity.create({
        leadId: lead.id,
        counsellorId: req.user?.id || null,
        type: 'Note',
        remarks: 'Lead created via bulk CSV import'
      });

      created++;
    }

    return res.status(201).json({ success: true, created, skipped, total: leads.length, errors });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to import leads', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const addLeadActivity = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, remarks } = req.body;
    if (!ACTIVITY_TYPES.includes(type) || !String(remarks || '').trim()) {
      return res.status(400).json({ success: false, message: 'A valid type and remarks are required' });
    }
    const lead = await Lead.findByPk(id);
    if (!lead || !canTouchLead(req, lead)) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }
    const activity = await LeadActivity.create({
      leadId: id,
      counsellorId: req.user?.id || null,
      type,
      remarks: String(remarks).trim().slice(0, 1000)
    });
    return res.status(201).json({ success: true, activity });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to log activity', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// People a lead can be assigned to: active staff who work on leads (so the person assigning does not
// need access to the full user list). Minimal fields only.
export const getLeadAssignees = async (req, res) => {
  try {
    const rows = await UserRole.findAll({
      include: [
        { model: User, attributes: ['id', 'fullName', 'status'], where: { status: 'active' } },
        { model: Role, attributes: ['name'] },
        { model: AccessProfile, as: 'profile', attributes: ['displayName', 'permissions'] },
      ],
    });
    const assignees = rows
      .filter((r) => {
        const role = r.Role?.name;
        if (['student', 'parent', 'partner'].includes(role)) return false;
        if (r.profile) return (r.profile.permissions || []).some((p) => p.startsWith('leads.'));
        return ['counsellor', 'admin', 'super_admin'].includes(role);
      })
      .map((r) => ({ id: r.User.id, fullName: r.User.fullName, role: r.profile?.displayName || r.Role?.name }));
    return res.json({ success: true, users: assignees });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load team list' });
  }
};
