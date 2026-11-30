import { Op } from 'sequelize';
import { Notification, User } from '../models/index.js';
import { prefsFor } from '../services/notifier.js';

export const getNotificationPrefs = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    return res.json({ success: true, preferences: prefsFor(user), contact: { email: user?.email, phone: user?.phone } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load preferences' });
  }
};

export const updateNotificationPrefs = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    const current = prefsFor(user);
    const next = { ...current };
    for (const k of ['email', 'sms', 'whatsapp']) if (typeof req.body[k] === 'boolean') next[k] = req.body[k];
    await user.update({ notificationPrefs: next });
    return res.json({ success: true, preferences: next });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save preferences' });
  }
};

// Optional filters: ?channel=app|email|sms|whatsapp  &limit=1..100
// With no channel filter the header bell only gets in-app notifications (channel entries are
// delivery-log rows for the update center, not extra alerts).
export const getMyNotifications = async (req, res) => {
  try {
    const where = { userId: req.user.id };
    const channel = typeof req.query.channel === 'string' ? req.query.channel : undefined;
    if (channel && channel !== 'all') where.channel = channel;
    else if (!channel) where.channel = { [Op.or]: ['app', null] };
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);

    const notifications = await Notification.findAll({ where, order: [['createdAt', 'DESC']], limit });
    const unreadCount = await Notification.count({ where: { userId: req.user.id, isRead: false, channel: { [Op.or]: ['app', null] } } });
    return res.json({ success: true, notifications, unreadCount });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch notifications', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOne({ where: { id, userId: req.user.id } });
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    await notification.update({ isRead: true });
    return res.json({ success: true, notification });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update notification', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.update({ isRead: true }, { where: { userId: req.user.id, isRead: false } });  // all channels
    return res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update notifications', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Helper used internally by other controllers (applications, leads, etc.) to raise an in-app notification
export const notifyUser = async (userId, { title, message, type = 'system', link = null }) => {
  try {
    await Notification.create({ userId, title, message, type, link });
  } catch (error) {
    console.error('Failed to create notification:', error.message);
  }
};
