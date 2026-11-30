// Permission catalogue + the default permissions of the built-in roles.
//
// A user's effective permissions are:
//   - the permissions of their custom Access Profile, if one is assigned, otherwise
//   - the defaults of their built-in role (below).
// Super Admin always has everything. `users.manage` and `roles.manage` can never be given to a custom profile.

export const PERMISSIONS = [
  { key: 'overview.view', group: 'General', label: 'Dashboard overview', hint: 'Summary numbers on the admin dashboard' },

  { key: 'leads.view', group: 'Leads / CRM', label: 'See leads assigned to them', hint: 'Only the leads given to this person' },
  { key: 'leads.view_all', group: 'Leads / CRM', label: 'See ALL leads', hint: 'Every enquiry in the system' },
  { key: 'leads.update', group: 'Leads / CRM', label: 'Change lead status & add notes', hint: 'Call outcome, follow-up notes' },
  { key: 'leads.assign', group: 'Leads / CRM', label: 'Assign leads to team members', hint: 'Give leads to callers' },
  { key: 'leads.import', group: 'Leads / CRM', label: 'Import leads from CSV', hint: '' },

  { key: 'colleges.edit', group: 'Colleges & Courses', label: 'Edit colleges', hint: 'College reps can only edit their own college' },
  { key: 'colleges.create_delete', group: 'Colleges & Courses', label: 'Add / delete colleges', hint: '' },
  { key: 'colleges.dashboard', group: 'Colleges & Courses', label: 'College performance dashboard', hint: '' },
  { key: 'courses.manage', group: 'Colleges & Courses', label: 'Manage courses', hint: 'Add, edit, delete courses' },

  { key: 'exams.manage', group: 'Content', label: 'Manage exams & mock tests', hint: '' },
  { key: 'cutoffs.manage', group: 'Content', label: 'Manage predictor cutoffs', hint: '' },
  { key: 'boards.manage', group: 'Content', label: 'Manage board exams', hint: '' },
  { key: 'scholarships.manage', group: 'Content', label: 'Manage scholarships', hint: '' },
  { key: 'articles.manage', group: 'Content', label: 'Manage articles / news', hint: '' },
  { key: 'moderation.manage', group: 'Content', label: 'Moderate Q&A and reviews', hint: '' },

  { key: 'applications.view', group: 'Admissions', label: 'See student applications', hint: 'Names, phones, documents' },
  { key: 'applications.manage', group: 'Admissions', label: 'Update applications', hint: 'Change status, verify documents, issue offers' },

  { key: 'fees.view', group: 'Accounts', label: 'See fee collection summary', hint: '' },
  { key: 'attendance.mark', group: 'Accounts', label: 'Mark attendance', hint: '' },

  { key: 'users.view', group: 'Team', label: 'See users & roles list', hint: 'Read only' },
  { key: 'users.manage', group: 'Team', label: 'Create / change / delete users', hint: 'Super Admin only', superOnly: true },
  { key: 'roles.manage', group: 'Team', label: 'Create & edit roles / permissions', hint: 'Super Admin only', superOnly: true },
];

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);
export const ASSIGNABLE_KEYS = PERMISSIONS.filter((p) => !p.superOnly).map((p) => p.key);

const adminKeys = PERMISSION_KEYS.filter((k) => !['users.manage', 'roles.manage'].includes(k));

// What each built-in role may do when no custom profile is assigned.
export const DEFAULT_ROLE_PERMISSIONS = {
  super_admin: ['*'],
  admin: adminKeys,
  counsellor: ['leads.view', 'leads.update'],
  college_rep: ['colleges.edit', 'colleges.dashboard', 'applications.view', 'applications.manage'],
  faculty: ['attendance.mark'],
  accounts: ['fees.view'],
  moderator: ['moderation.manage'],
  partner: [],
  student: [],
  parent: [],
};

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin / Content',
  counsellor: 'Counsellor (CRM only)',
  college_rep: 'College Rep (own college)',
  faculty: 'Faculty',
  accounts: 'Accounts & Fees',
  moderator: 'Moderator',
  partner: 'Franchise Partner',
  student: 'Student',
  parent: 'Parent',
};
