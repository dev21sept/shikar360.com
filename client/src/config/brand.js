// Single place to change the site brand, contact details and links.
export const BRAND = {
  name: 'Edusetu',
  legalName: 'Edusetu Education Pvt. Ltd.',
  tagline: 'Compare. Choose. Connect.',
  phone: '+91 7428 800 111',
  phoneHref: 'tel:+917428800111',
  whatsappNumber: '917428800111',
  email: 'info@edusetu.com',
  supportEmail: 'support@edusetu.com',
  address: 'Indore, Madhya Pradesh, India',
};

// The checkout currently runs against a DEMO gateway (no real charge). Set to false once a real
// payment gateway is connected on the server (server/services/paymentGateway.js).
export const PAYMENTS_DEMO = true;

export const whatsappLink = (text = 'Hi Edusetu, I would like guidance for admissions.') =>
  `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(text)}`;
