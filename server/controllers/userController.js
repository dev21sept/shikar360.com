import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { User, Role, UserRole, College, AccessProfile } from '../models/index.js';
import { clearPermissionCache } from '../middleware/auth.js';

// A custom role (access profile) always uses the plain 'admin' identity: a global workspace whose screens and
// API access are limited to the profile's permissions.
const resolveRoleInput = async ({ roleName, accessProfileId }) => {
  if (accessProfileId) {
    const profile = await AccessProfile.findByPk(accessProfileId);
    if (!profile) return { error: 'Custom role not found' };
    const role = await Role.findOne({ where: { name: 'admin' } });
    return { role, profile };
  }
  const role = await Role.findOne({ where: { name: roleName } });
  if (!role) return { error: `Unknown role: ${roleName}` };
  return { role, profile: null };
};

// Never leave the system without an active Super Admin.
const isLastSuperAdmin = async (userId) => {
  const supers = await UserRole.findAll({ include: [{ model: Role, where: { name: 'super_admin' } }] });
  const ids = supers.map((s) => s.userId);
  if (!ids.includes(Number(userId))) return false;
  const active = await User.count({ where: { id: ids.filter((i) => i !== Number(userId)), status: 'active' } });
  return active === 0;
};

// List all users with their role + tenant college, for the Super Admin "Users & Roles" screen.
export const getUsers = async (req, res) => {
  try {
    const { search, role, status } = req.query;
    const where = {};
    if (search) {
      where[Op.or] = [
        { fullName: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } }
      ];
    }
    if (status) where.status = status;

    const users = await User.findAll({
      where,
      attributes: ['id', 'fullName', 'email', 'phone', 'avatarUrl', 'status', 'lastLoginAt', 'createdAt'],
      include: [{
        model: UserRole,
        include: [
          { model: Role },
          { model: AccessProfile, as: 'profile' },
        ]
      }],
      order: [['createdAt', 'DESC']]
    });

    let results = users.map((u) => {
      const ur = u.UserRoles?.[0];
      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        avatarUrl: u.avatarUrl,
        status: u.status,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        role: ur?.Role?.name || null,
        roleDisplayName: ur?.profile?.displayName || ur?.Role?.displayName || null,
        accessProfileId: ur?.accessProfileId || null,
        profileName: ur?.profile?.displayName || null,
        tenantId: ur?.tenantId || null,
        userRoleId: ur?.id || null
      };
    });

    if (role) results = results.filter((u) => u.role === role);

    return res.json({ success: true, count: results.length, users: results });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch users', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const getRoles = async (req, res) => {
  try {
    const roles = await Role.findAll({ order: [['name', 'ASC']] });
    return res.json({ success: true, roles });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch roles', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Super Admin creates a staff/portal account directly (counsellor, college_rep, faculty, accounts, admin, etc.)
export const createUser = async (req, res) => {
  try {
    const { fullName, email, phone, password, roleName, tenantId, accessProfileId } = req.body;
    if (!fullName || !email || !phone || !password || (!roleName && !accessProfileId)) {
      return res.status(400).json({ success: false, message: 'fullName, email, phone, password and a role are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const { role, profile, error: roleError } = await resolveRoleInput({ roleName, accessProfileId });
    if (roleError) {
      return res.status(400).json({ success: false, message: roleError });
    }

    const existing = await User.findOne({ where: { [Op.or]: [{ email }, { phone }] } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A user with this email or phone already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      fullName,
      email,
      phone,
      passwordHash,
      status: 'active',
      isPhoneVerified: true,
      referralCode: roleName === 'partner' ? `S360-${phone.slice(-4)}${Date.now().toString().slice(-3)}` : null
    });

    const userRole = await UserRole.create({
      userId: user.id,
      roleId: role.id,
      accessProfileId: profile?.id || null,
      tenantId: !profile && ['college_rep', 'faculty', 'accounts'].includes(roleName) ? (tenantId || null) : null
    });

    return res.status(201).json({
      success: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        status: user.status,
        role: profile ? profile.name : role.name,
        tenantId: userRole.tenantId
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create user', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Change a user's role and/or tenant (college) assignment.
export const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { roleName, tenantId, accessProfileId } = req.body;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (Number(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot change your own role.' });
    }

    if (roleName || accessProfileId) {
      const { role, profile, error: roleError } = await resolveRoleInput({ roleName, accessProfileId });
      if (roleError) {
        return res.status(400).json({ success: false, message: roleError });
      }
      if (role.name !== 'super_admin' && await isLastSuperAdmin(id)) {
        return res.status(400).json({ success: false, message: 'This is the last active Super Admin. Create another Super Admin first.' });
      }

      if (tenantId) {
        const college = await College.findByPk(tenantId);
        if (!college) {
          return res.status(400).json({ success: false, message: 'Tenant college not found' });
        }
      }

      const [userRole] = await UserRole.findOrCreate({
        where: { userId: user.id },
        defaults: { userId: user.id, roleId: role.id, tenantId: profile ? null : (tenantId || null), accessProfileId: profile?.id || null }
      });
      await userRole.update({ roleId: role.id, tenantId: profile ? null : (tenantId || null), accessProfileId: profile?.id || null });
      clearPermissionCache(user.id);
    }

    return res.json({ success: true, message: 'User role updated successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update user role', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['active', 'inactive', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (status !== 'active' && (Number(id) === req.user.id || await isLastSuperAdmin(id))) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate yourself or the last active Super Admin.' });
    }
    await user.update({ status });
    clearPermissionCache(user.id);
    return res.json({ success: true, message: 'User status updated successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update user status', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (Number(id) === req.user.id || await isLastSuperAdmin(id)) {
      return res.status(400).json({ success: false, message: 'You cannot delete yourself or the last active Super Admin.' });
    }
    await UserRole.destroy({ where: { userId: id } });
    await user.destroy();
    clearPermissionCache(Number(id));
    return res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete user', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
