// Roles & Permissions screen (Super Admin): permission catalogue and custom Access Profiles.
import { Op } from 'sequelize';
import { AccessProfile, UserRole, Role } from '../models/index.js';
import { PERMISSIONS, ASSIGNABLE_KEYS, DEFAULT_ROLE_PERMISSIONS, ROLE_LABELS } from '../config/permissions.js';
import { clearPermissionCache } from '../middleware/auth.js';

const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const slugify = (s) => str(s, 60).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

// Only known, assignable permission keys are accepted (never users.manage / roles.manage).
const cleanPermissions = (list) => {
  if (!Array.isArray(list)) return { error: 'permissions must be a list' };
  const bad = list.filter((k) => !ASSIGNABLE_KEYS.includes(k));
  if (bad.length) return { error: `Unknown or not-assignable permission: ${bad[0]}` };
  return { value: [...new Set(list)] };
};

export const getPermissionCatalogue = async (req, res) => {
  try {
    const systemRoles = Object.keys(DEFAULT_ROLE_PERMISSIONS).map((name) => ({
      name, label: ROLE_LABELS[name] || name, permissions: DEFAULT_ROLE_PERMISSIONS[name], system: true,
    }));
    return res.json({ success: true, permissions: PERMISSIONS, systemRoles });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load permissions' });
  }
};

export const listProfiles = async (req, res) => {
  try {
    const profiles = await AccessProfile.findAll({ order: [['displayName', 'ASC']] });
    const counts = await UserRole.findAll({ attributes: ['accessProfileId'], where: { accessProfileId: { [Op.ne]: null } }, raw: true });
    const byProfile = counts.reduce((m, r) => ({ ...m, [r.accessProfileId]: (m[r.accessProfileId] || 0) + 1 }), {});
    return res.json({ success: true, profiles: profiles.map((p) => ({ ...p.toJSON(), userCount: byProfile[p.id] || 0 })) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load roles' });
  }
};

export const createProfile = async (req, res) => {
  try {
    const displayName = str(req.body.displayName, 60);
    if (displayName.length < 2) return res.status(400).json({ success: false, message: 'Role name is required' });
    const name = slugify(displayName);
    if (!name || Object.keys(DEFAULT_ROLE_PERMISSIONS).includes(name)) {
      return res.status(400).json({ success: false, message: 'Choose a different role name (it clashes with a built-in role)' });
    }
    const perms = cleanPermissions(req.body.permissions ?? []);
    if (perms.error) return res.status(400).json({ success: false, message: perms.error });
    if (await AccessProfile.findOne({ where: { name } })) return res.status(409).json({ success: false, message: 'A role with this name already exists' });

    const profile = await AccessProfile.create({ name, displayName, description: str(req.body.description, 200), permissions: perms.value });
    return res.status(201).json({ success: true, profile });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create role' });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const profile = await AccessProfile.findByPk(req.params.id);
    if (!profile) return res.status(404).json({ success: false, message: 'Role not found' });
    const patch = {};
    if (req.body.displayName != null) {
      const displayName = str(req.body.displayName, 60);
      if (displayName.length < 2) return res.status(400).json({ success: false, message: 'Role name is required' });
      patch.displayName = displayName;
    }
    if (req.body.description != null) patch.description = str(req.body.description, 200);
    if (req.body.permissions != null) {
      const perms = cleanPermissions(req.body.permissions);
      if (perms.error) return res.status(400).json({ success: false, message: perms.error });
      patch.permissions = perms.value;
    }
    await profile.update(patch);
    clearPermissionCache();   // everyone with this role gets the new permissions immediately
    return res.json({ success: true, profile });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update role' });
  }
};

export const deleteProfile = async (req, res) => {
  try {
    const profile = await AccessProfile.findByPk(req.params.id);
    if (!profile) return res.status(404).json({ success: false, message: 'Role not found' });
    const inUse = await UserRole.count({ where: { accessProfileId: profile.id } });
    if (inUse) return res.status(409).json({ success: false, message: `${inUse} user(s) still have this role. Move them to another role first.` });
    await profile.destroy();
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete role' });
  }
};

// helper for userController: a custom profile always rides on the plain "admin" identity (global workspace)
export const adminBaseRole = () => Role.findOne({ where: { name: 'admin' } });
