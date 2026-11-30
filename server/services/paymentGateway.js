// DEMO payment gateway.
//
// This validates the instrument and returns a simulated result - NO real money moves.
// To go live, replace `charge()` with a call to a PCI-compliant gateway (Razorpay, Cashfree, ...)
// using its hosted checkout / tokenised card flow, and verify the gateway's webhook signature.
//
// Security rules followed here:
//   - full card number and CVV are never stored or logged; only brand + last 4 digits are kept
//   - demo decline trigger: a card ending in 0002 is declined (to test the failure path)
import crypto from 'crypto';

export const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank', 'Bank of Baroda'];
export const WALLETS = ['Paytm', 'PhonePe', 'Amazon Pay', 'Mobikwik'];

const luhn = (digits) => {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
};

export const cardBrand = (digits) => {
  if (/^4/.test(digits)) return 'VISA';
  if (/^(5[1-5]|2(2[2-9][1-9]|2[3-9]|[3-6]|7[01]|720))/.test(digits)) return 'MASTERCARD';
  if (/^3[47]/.test(digits)) return 'AMEX';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RUPAY';
  return 'CARD';
};

function validateCard(card = {}) {
  const digits = String(card.number || '').replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(digits) || !luhn(digits)) return { error: 'Invalid card number' };
  if (!String(card.name || '').trim()) return { error: 'Card holder name is required' };
  const m = String(card.expiry || '').match(/^(\d{2})\s*\/\s*(\d{2})$/);
  if (!m) return { error: 'Expiry must be MM/YY' };
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return { error: 'Invalid expiry month' };
  const now = new Date();
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) return { error: 'Card has expired' };
  if (!/^\d{3,4}$/.test(String(card.cvv || ''))) return { error: 'Invalid CVV' };
  return { digits };
}

const newId = (prefix) => `${prefix}${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

// Returns { ok, error?, transactionId?, instrument?, failureReason? }.  `error` = bad input (HTTP 400),
// `failureReason` = the (simulated) gateway declined it.
export function charge({ method, details = {} }) {
  let instrument;

  if (method === 'card' || method === 'international') {
    const v = validateCard(details);
    if (v.error) return { ok: false, error: v.error };
    instrument = `${cardBrand(v.digits)} ****${v.digits.slice(-4)}`;
    if (v.digits.endsWith('0002')) return { ok: false, failureReason: 'Card declined by issuer (demo)', instrument };
  } else if (method === 'upi') {
    const id = String(details.upiId || '').trim();
    if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(id)) return { ok: false, error: 'Enter a valid UPI ID (e.g. name@bank)' };
    instrument = `UPI ${id}`;
  } else if (method === 'netbanking') {
    if (!BANKS.includes(details.bank)) return { ok: false, error: 'Select a bank' };
    instrument = `NetBanking ${details.bank}`;
  } else if (method === 'wallet') {
    if (!WALLETS.includes(details.wallet)) return { ok: false, error: 'Select a wallet' };
    instrument = `Wallet ${details.wallet}`;
  } else {
    return { ok: false, error: 'Unsupported payment method' };
  }

  return { ok: true, transactionId: newId('TXN'), instrument };
}

export const newReceiptNumber = () => `RCPT-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
