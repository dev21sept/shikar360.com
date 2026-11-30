// Sends the login OTP by SMS. The provider is chosen with environment variables, so no code change is
// needed to go live - just fill the .env of the server.
//
//   SMS_PROVIDER=twilio   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM (or TWILIO_MESSAGING_SERVICE_SID)
//   SMS_PROVIDER=msg91    MSG91_AUTH_KEY, MSG91_TEMPLATE_ID  (the OTP template must be DLT-approved in India)
//   SMS_PROVIDER=webhook  SMS_WEBHOOK_URL (+ optional SMS_WEBHOOK_TOKEN): we POST {phone, otp, message} as JSON,
//                         so any SMS / WhatsApp gateway or automation tool can deliver it.
//
// If no provider is configured, OTPs are only shown on screen in development (never in production).

const TIMEOUT_MS = 10_000;

const withTimeout = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });

export const smsConfigured = () => ['twilio', 'msg91', 'webhook'].includes((process.env.SMS_PROVIDER || '').toLowerCase());

// Resolves { ok: true } or { ok: false, error }. Never logs the OTP itself.
export async function sendOtpSms(phone, otp) {
  const provider = (process.env.SMS_PROVIDER || '').toLowerCase();
  const message = `${otp} is your Shikhar360 verification code. It is valid for 5 minutes. Do not share it with anyone.`;
  const e164 = `+91${phone}`;

  try {
    if (provider === 'twilio') {
      const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from, TWILIO_MESSAGING_SERVICE_SID: service } = process.env;
      if (!sid || !token || !(from || service)) return { ok: false, error: 'Twilio is not fully configured' };
      const body = new URLSearchParams({ To: e164, Body: message });
      if (service) body.set('MessagingServiceSid', service); else body.set('From', from);
      const res = await withTimeout(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      return res.ok ? { ok: true } : { ok: false, error: `Twilio responded ${res.status}` };
    }

    if (provider === 'msg91') {
      const { MSG91_AUTH_KEY: authkey, MSG91_TEMPLATE_ID: templateId } = process.env;
      if (!authkey || !templateId) return { ok: false, error: 'MSG91 is not fully configured' };
      const url = `https://control.msg91.com/api/v5/otp?${new URLSearchParams({ template_id: templateId, mobile: `91${phone}`, otp })}`;
      const res = await withTimeout(url, { method: 'POST', headers: { authkey, 'Content-Type': 'application/json' }, body: '{}' });
      const json = await res.json().catch(() => ({}));
      return res.ok && json.type !== 'error' ? { ok: true } : { ok: false, error: `MSG91 responded ${res.status}` };
    }

    if (provider === 'webhook') {
      const url = process.env.SMS_WEBHOOK_URL;
      if (!url) return { ok: false, error: 'SMS_WEBHOOK_URL is not set' };
      const headers = { 'Content-Type': 'application/json' };
      if (process.env.SMS_WEBHOOK_TOKEN) headers.Authorization = `Bearer ${process.env.SMS_WEBHOOK_TOKEN}`;
      const res = await withTimeout(url, { method: 'POST', headers, body: JSON.stringify({ phone: e164, otp, message }) });
      return res.ok ? { ok: true } : { ok: false, error: `Webhook responded ${res.status}` };
    }
  } catch (error) {
    return { ok: false, error: `SMS request failed (${error.name})` };
  }
  return { ok: false, error: 'not-configured' };
}
