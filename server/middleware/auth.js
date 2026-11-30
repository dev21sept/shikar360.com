import jwt from 'jsonwebtoken';
import { User, Role, UserRole, AccessProfile } from '../models/index.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../config/permissions.js';

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be set in production');
}
export const JWT_SECRET = process.env.JWT_SECRET || 'dev_only_insecure_secret';

export const generateTokens = (user, roleName, tenantId = null) => {
  const payload = {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    role: roleName,
    tenantId: tenantId
  };

  // `typ` stops a long-lived refresh token from being used as an access token.
  const accessToken = jwt.sign({ ...payload, typ: 'access' }, JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ id: user.id, typ: 'refresh' }, JWT_SECRET, { expiresIn: '7d' });

  return { accessToken, refreshToken };
};

export const authenticateToken = async (req, res, next) => {
  try {
    let token = null;
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token' });
      }
      if (decoded.typ === 'refresh') {
        return res.status(401).json({ success: false, message: 'Invalid token type' });
      }
      req.user = decoded;
      next();
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Auth error', error: error.message });
  }
};

export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: `Access denied. Requires one of roles: ${allowedRoles.join(', ')}` 
      });
    }
    next();
  };
};

export const tenantIsolation = (req, res, next) => {
  // If user is super_admin or admin, allow unrestricted access
  if (['super_admin', 'admin'].includes(req.user.role)) {
    return next();
  }

  // College-scoped roles (college_rep, faculty, accounts)
  const targetCollegeId = Number(req.params.collegeId || req.body.collegeId || req.query.collegeId);
  if (!targetCollegeId) {
    return next();
  }

  if (Number(req.user.tenantId) !== targetCollegeId) {
    return res.status(403).json({ 
      success: false, 
      message: 'Tenant violation: You do not have permission to access or modify data for this college.' 
    });
  }

  next();
};

// ---------------------------------------------------------------------------------------------
// Permission checks (see config/permissions.js)
// Permissions are read from the database (not the token) so that changing someone's role/profile or
// suspending them takes effect within seconds, even while their login token is still valid.
// ---------------------------------------------------------------------------------------------
const permCache = new Map();           // userId -> { perms: Set<string>, at }
const PERM_TTL_MS = 10_000;

export const clearPermissionCache = (userId) => { if (userId) permCache.delete(Number(userId)); else permCache.clear(); };

export async function loadPermissions(userId) {
  const hit = permCache.get(Number(userId));
  if (hit && Date.now() - hit.at < PERM_TTL_MS) return hit.perms;

  const user = await User.findByPk(userId, { attributes: ['id', 'status'] });
  let perms = new Set();
  if (user && user.status === 'active') {
    const ur = await UserRole.findOne({ where: { userId }, include: [{ model: Role }, { model: AccessProfile, as: 'profile' }] });
    const roleName = ur?.Role?.name;
    if (roleName === 'super_admin') perms = new Set(['*']);
    else if (ur?.profile) perms = new Set(Array.isArray(ur.profile.permissions) ? ur.profile.permissions : []);
    else perms = new Set(DEFAULT_ROLE_PERMISSIONS[roleName] || []);
  }
  permCache.set(Number(userId), { perms, at: Date.now() });
  return perms;
}

export const permissionList = async (userId) => [...(await loadPermissions(userId))];
export const hasPermission = (req, key) => !!req.permissions && (req.permissions.has('*') || req.permissions.has(key));

// Allow the request if the user has ANY of the listed permissions.
export const requirePermission = (...keys) => async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    req.permissions = await loadPermissions(req.user.id);
    if (keys.some((k) => hasPermission(req, k))) return next();
    return res.status(403).json({ success: false, message: 'You do not have permission to do this.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Permission check failed' });
  }
};