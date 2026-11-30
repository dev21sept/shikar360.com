import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Op } from 'sequelize';
import { User, Role, UserRole, College } from '../models/index.js';
import jwt from 'jsonwebtoken';
import { generateTokens, JWT_SECRET, permissionList } from '../middleware/auth.js';
import { sendOtpSms, smsConfigured } from '../services/sms.js';

// In-memory OTP store for phone verification (phone -> { otp, expiresAt })
const otpStore = new Map();
const IS_PROD = process.env.NODE_ENV === 'production';

// Indian mobile number: 10 digits starting 6-9 (a leading +91 / 0 is tolerated).
const normalisePhone = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).replace(/\D/g, '').slice(-10) : '');
const validPhone = (p) => /^[6-9]\d{9}$/.test(p);
const OTP_COOLDOWN_MS = Number(process.env.OTP_COOLDOWN_SECONDS ?? 30) * 1000;

export const requestOtp = async (req, res) => {
  try {
    const phone = normalisePhone(req.body?.phone);
    if (!validPhone(phone)) {
      return res.status(400).json({ success: false, message: 'Valid 10-digit mobile number is required' });
    }

    // One OTP per phone per cooldown window (protects the SMS bill and the user from being spammed)
    const previous = otpStore.get(phone);
    if (previous && Date.now() - previous.sentAt < OTP_COOLDOWN_MS) {
      const wait = Math.ceil((OTP_COOLDOWN_MS - (Date.now() - previous.sentAt)) / 1000);
      return res.status(429).json({ success: false, message: `Please wait ${wait}s before requesting another OTP.`, retryAfterSeconds: wait });
    }

    // Fixed OTP only for the test number in non-production
    const otp = !IS_PROD && phone === '9999999999' ? '123456' : crypto.randomInt(100000, 1000000).toString();
    const record = { otp, expiresAt: Date.now() + 5 * 60 * 1000, attempts: 0, sentAt: Date.now() };
    const base = { success: true, message: `OTP sent to +91 ${phone}`, expiresInSeconds: 300 };

    if (smsConfigured()) {
      const sent = await sendOtpSms(phone, otp);
      if (!sent.ok) {
        console.error('OTP SMS failed:', sent.error);   // never log the OTP itself
        return res.status(502).json({ success: false, message: 'Could not send the SMS right now. Please try again in a moment.' });
      }
      otpStore.set(phone, record);
      return res.json(base);
    }

    if (IS_PROD) {
      console.error('OTP requested but no SMS provider is configured (set SMS_PROVIDER in the server .env).');
      return res.status(503).json({ success: false, message: 'Login by OTP is temporarily unavailable. Please try again later.' });
    }

    // Development only: no SMS provider, so hand the OTP back for on-screen testing.
    otpStore.set(phone, record);
    return res.json({ ...base, simulatedOtp: otp });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to send OTP', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const verifyOtpAndLogin = async (req, res) => {
  try {
    const { otp, fullName, password } = req.body || {};
    const phone = normalisePhone(req.body?.phone);
    // Self-registration is always 'student'; privileged roles are assigned by admins only.
    const roleName = 'student';
    if (!validPhone(phone) || !otp) {
      return res.status(400).json({ success: false, message: 'Phone and OTP are required' });
    }
    // Optional: a password chosen at registration (only used when this OTP creates a new account).
    if (password != null && (typeof password !== 'string' || password.length < 6 || password.length > 72)) {
      return res.status(400).json({ success: false, message: 'Password must be 6 to 72 characters' });
    }

    const storedData = otpStore.get(phone);
    if (!storedData || storedData.expiresAt < Date.now()) {
      otpStore.delete(phone);
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }
    if (storedData.otp !== String(otp)) {
      storedData.attempts = (storedData.attempts || 0) + 1;
      if (storedData.attempts >= 5) otpStore.delete(phone);
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }

    // Clear OTP
    otpStore.delete(phone);

    let user = await User.findOne({ where: { phone } });
    if (!user) {
      // Auto-register user if not existing
      const defaultEmail = `${phone}@shikhar360.in`;
      const salt = await bcrypt.genSalt(10);
      // The password they chose at registration, or a random unguessable one (OTP-only account)
      const passwordHash = await bcrypt.hash(password || crypto.randomBytes(24).toString('hex'), salt);

      user = await User.create({
        fullName: String(fullName || '').trim().slice(0, 100) || `User ${phone.slice(-4)}`,
        email: defaultEmail,
        phone,
        passwordHash,
        isPhoneVerified: true,
        status: 'active'
      });

      // Assign role
      const role = await Role.findOne({ where: { name: roleName } });
      if (role) {
        await UserRole.create({
          userId: user.id,
          roleId: role.id
        });
      }
    }

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: 'This account is inactive. Please contact the administrator.' });
    }

    // Get primary role & tenantId
    const userRole = await UserRole.findOne({
      where: { userId: user.id },
      include: [{ model: Role }]
    });

    const activeRole = userRole?.Role?.name || 'student';
    const tenantId = userRole?.tenantId || null;

    const tokens = generateTokens(user, activeRole, tenantId);
    const permissions = await permissionList(user.id);

    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      // The frontend is on another domain in production, so the cookie must be allowed cross-site.
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 15 * 60 * 1000
    });

    return res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: activeRole,
        tenantId,
        permissions
      },
      tokens
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Login failed', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const passwordLogin = async (req, res) => {
  try {
    const { identifier, password } = req.body; // email, phone, or username
    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: 'Email/Phone/Username and password are required' });
    }

    const isEmail = identifier.includes('@');
    const user = await User.findOne({
      where: isEmail ? { email: identifier } : { [Op.or]: [{ phone: identifier }, { username: identifier }] }
    });

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: 'This account is inactive. Please contact the administrator.' });
    }

    const userRole = await UserRole.findOne({
      where: { userId: user.id },
      include: [{ model: Role }]
    });

    const activeRole = userRole?.Role?.name || 'student';
    const tenantId = userRole?.tenantId || null;

    let tenantCollege = null;
    if (tenantId) {
      tenantCollege = await College.findByPk(tenantId, { attributes: ['id', 'name', 'slug', 'logoUrl'] });
    }

    const tokens = generateTokens(user, activeRole, tenantId);
    const permissions = await permissionList(user.id);

    return res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: activeRole,
        tenantId,
        tenantCollege,
        permissions
      },
      tokens
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Login failed', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Exchanges a valid refresh token for a fresh access token (and a rotated refresh token).
// Role and tenant are re-read from the database so role changes / suspensions take effect.
export const refreshSession = async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    let payload;
    try {
      payload = jwt.verify(String(refreshToken || ''), JWT_SECRET);
    } catch {
      return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
    }
    if (payload.typ !== 'refresh') {
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }
    const user = await User.findByPk(payload.id);
    if (!user || user.status !== 'active') {
      return res.status(401).json({ success: false, message: 'Account unavailable' });
    }
    const userRole = await UserRole.findOne({ where: { userId: user.id }, include: [{ model: Role }] });
    const tokens = generateTokens(user, userRole?.Role?.name || 'student', userRole?.tenantId || null);
    return res.json({ success: true, tokens });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Could not refresh session' });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'fullName', 'email', 'phone', 'avatarUrl', 'isPhoneVerified', 'status']
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    let tenantCollege = null;
    if (req.user.tenantId) {
      tenantCollege = await College.findByPk(req.user.tenantId, { attributes: ['id', 'name', 'slug', 'logoUrl'] });
    }

    return res.json({
      success: true,
      user: {
        ...user.toJSON(),
        role: req.user.role,
        tenantId: req.user.tenantId,
        tenantCollege,
        permissions: await permissionList(req.user.id)
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error fetching profile', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const setupInitialAdmin = async (req, res) => {
  try {
    const totalUsers = await User.count();
    // Key accepted only via body/header (never the URL, which gets logged)
    const providedKey = req.body?.secretKey || req.headers['x-setup-key'];
    const setupKey = process.env.SETUP_KEY || process.env.JWT_SECRET;
    const isAuthorized = totalUsers === 0 || (providedKey && setupKey && providedKey === setupKey);

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Admin already initialized. Provide secretKey (JWT_SECRET) to reset/update.'
      });
    }

    const email = req.body?.email || 'admin@shikhar360.in';
    const password = req.body?.password;
    const phone = req.body?.phone || '9999900001';
    const username = req.body?.username || 'shikhar360';
    const fullName = req.body?.fullName || 'Super Administrator';

    if (!password || String(password).length < 8) {
      return res.status(400).json({ success: false, message: 'POST a JSON body with a password of at least 8 characters' });
    }

    // Ensure roles exist
    const rolesList = [
      { name: 'super_admin', displayName: 'Super Administrator', description: 'Full access' },
      { name: 'admin', displayName: 'Admissions Administrator', description: 'Manages admissions' },
      { name: 'counsellor', displayName: 'Education Counsellor', description: 'Student counseling' },
      { name: 'college_rep', displayName: 'College Representative', description: 'College rep' },
      { name: 'faculty', displayName: 'Faculty Member', description: 'Faculty' },
      { name: 'accounts', displayName: 'Accounts', description: 'Accounts' },
      { name: 'student', displayName: 'Student', description: 'Student' },
      { name: 'parent', displayName: 'Parent', description: 'Parent' },
      { name: 'partner', displayName: 'Partner', description: 'Partner' },
      { name: 'moderator', displayName: 'Community Moderator', description: 'Moderates Q&A and reviews' },
    ];

    for (const r of rolesList) {
      await Role.findOrCreate({ where: { name: r.name }, defaults: r });
    }

    const adminRole = await Role.findOne({ where: { name: 'super_admin' } });

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    let [user, created] = await User.findOrCreate({
      where: { email },
      defaults: {
        fullName,
        username,
        email,
        phone,
        passwordHash,
        status: 'active',
        isPhoneVerified: true
      }
    });

    if (!created) {
      user.passwordHash = passwordHash;
      user.status = 'active';
      user.isPhoneVerified = true;
      if (!user.username) user.username = username;
      await user.save();
    }

    await UserRole.findOrCreate({
      where: { userId: user.id, roleId: adminRole.id },
      defaults: { userId: user.id, roleId: adminRole.id, tenantId: null }
    });

    return res.json({
      success: true,
      message: created ? 'Admin account created successfully!' : 'Admin credentials updated successfully!',
      credentials: {
        email,
        username,
        phone,
        role: 'super_admin'
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Setup failed', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

