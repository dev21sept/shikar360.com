// Creates the in-app notification plus one "update center" entry per channel the student enabled.
//
// NOTE: there is no SMS / WhatsApp / email provider wired in yet. `deliver()` is the single place
// to connect one (e.g. Twilio, WhatsApp Business API, SMTP/SES). Until then, channel entries are
// recorded as a delivery log so the student's update center shows what would be sent.
import { Notification, User } from '../models/index.js';

export const DEFAULT_PREFS = { email: true, sms: true, whatsapp: true };

export const prefsFor = (user) => ({ ...DEFAULT_PREFS, ...(user?.notificationPrefs || {}) });

// eslint-disable-next-line no-unused-vars
async function deliver(channel, user, payload) {
  // TODO: integrate a real provider here. Never log message bodies containing personal data in production.
  return true;
}

export async function notifyStudent(userId, { title, message, type = 'application', link = null }) {
  try {
    const user = await User.findByPk(userId);
    await Notification.create({ userId, title, message, type, link, channel: 'app' });
    if (!user) return;
    const prefs = prefsFor(user);
    const channels = [
      ['whatsapp', prefs.whatsapp && user.phone, 'WhatsApp Update'],
      ['email', prefs.email && user.email, 'Email Update'],
      ['sms', prefs.sms && user.phone, 'SMS Update'],
    ];
    for (const [channel, enabled, label] of channels) {
      if (!enabled) continue;
      await deliver(channel, user, { title, message });
      await Notification.create({ userId, title: label, message, type, link, channel });
    }
  } catch (error) {
    console.error('Failed to notify student:', error.message);
  }
}
