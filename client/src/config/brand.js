// Single place to change the site brand, contact details and links.
export const BRAND = {
  name: 'Shikhar360',
  legalName: 'Shikhar360 Education Pvt. Ltd.',
  tagline: 'Compare. Choose. Connect.',
  phone: '+91 7428 800 111',
  phoneHref: 'tel:+917428800111',
  whatsappNumber: '917428800111',
  email: 'info@shikhar360.com',
  supportEmail: 'support@shikhar360.com',
  address: 'Indore, Madhya Pradesh, India',
};

// The checkout currently runs against a DEMO gateway (no real charge). Set to false once a real
// payment gateway is connected on the server (server/services/paymentGateway.js).
export const PAYMENTS_DEMO = true;

export const whatsappLink = (text = 'Hi Shikhar360, I would like guidance for admissions.') =>
  `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(text)}`;
