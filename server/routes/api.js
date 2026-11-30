import express from 'express';
import { requestOtp, verifyOtpAndLogin, passwordLogin, getMe, setupInitialAdmin, refreshSession } from '../controllers/authController.js';
import { getColleges, getCollegeBySlug, compareColleges, createCollege, updateCollege, deleteCollege, getCollegeRepStats } from '../controllers/collegeController.js';
import { getCategories, getCourses, getPrograms, getCourseBySlug, createCourse, updateCourse, deleteCourse } from '../controllers/courseController.js';
import { createLead, getLeads, updateLeadStatus, addLeadActivity, bulkAssignLeads, getLeadAssignees, importLeads } from '../controllers/leadController.js';
import { getHomepageStats, getTestimonials } from '../controllers/statsController.js';
import { getAttendanceSummary, markAttendance, getStudentResults } from '../controllers/academicController.js';
import { getStudentLedger, payFee, getAccountsSummary } from '../controllers/feeController.js';
import { getExams, getExamBySlug, createExam, updateExam, deleteExam } from '../controllers/examController.js';
import { getScholarships, getScholarshipBySlug, createScholarship, updateScholarship, deleteScholarship } from '../controllers/scholarshipController.js';
import { getQuestions, getQuestionById, createQuestion, addAnswer, deleteQuestion, getAllQuestionsAdmin, updateQuestionStatus } from '../controllers/qnaController.js';
import { createReview, deleteReview, getAllReviewsAdmin, updateReviewStatus } from '../controllers/reviewController.js';
import { predictColleges, createCutoff, deleteCutoff, getCutoffs, updateCutoff } from '../controllers/predictorController.js';
import { createApplication, getMyApplications, getAllApplications, updateApplicationStatus } from '../controllers/applicationController.js';
import { getArticles, getArticleBySlug, createArticle, updateArticle, deleteArticle } from '../controllers/articleController.js';
import { getMyNotifications, markNotificationRead, markAllNotificationsRead, getNotificationPrefs, updateNotificationPrefs } from '../controllers/notificationController.js';
import {
  getApplication, saveDraft, uploadDocument, deleteDocument, downloadDocument, setDocumentStatus, applyCoupon,
  submitApplication, issueOffer, acceptOffer, demoAdvance, listPayments, makePayment, myPayments,
} from '../controllers/admissionController.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { getMockTests, getMockTestForAttempt, submitMockAttempt, getMyAttempts, createMockTest, deleteMockTest } from '../controllers/mockTestController.js';
import { getCareerQuestions, submitCareerAssessment, getMyCareerAssessments } from '../controllers/careerController.js';
import { getPartnerStats } from '../controllers/partnerController.js';
import { getBoards, getBoardBySlug, createBoard, updateBoard, deleteBoard } from '../controllers/boardController.js';
import { getUsers, getRoles, createUser, updateUserRole, updateUserStatus, deleteUser } from '../controllers/userController.js';
import { authenticateToken, authorizeRoles, requirePermission, tenantIsolation } from '../middleware/auth.js';
import { getPermissionCatalogue, listProfiles, createProfile, updateProfile, deleteProfile } from '../controllers/accessController.js';

const router = express.Router();

// ================= PUBLIC ROUTES =================
router.get('/stats', getHomepageStats);
router.get('/testimonials', getTestimonials);

router.get('/colleges', getColleges);
router.get('/colleges/:slug', getCollegeBySlug);
router.get('/compare', compareColleges);

router.get('/categories', getCategories);
router.get('/courses', getCourses);
router.get('/programs', getPrograms);
router.get('/courses/:slug', getCourseBySlug);

// Public form: limit submissions per IP so it can't be used to spam the CRM
router.post('/leads', rateLimit({ windowMs: 60_000, max: 10, message: 'Too many enquiries from this device. Please try again in a minute.' }), createLead);

router.get('/exams', getExams);
router.get('/exams/:slug', getExamBySlug);

router.get('/scholarships', getScholarships);
router.get('/scholarships/:slug', getScholarshipBySlug);

router.get('/questions', getQuestions);
router.get('/questions/:id', getQuestionById);

router.get('/predictor/:examSlug', predictColleges);

router.get('/articles', getArticles);
router.get('/articles/:slug', getArticleBySlug);

router.get('/mock-tests', getMockTests);
router.get('/mock-tests/:id/attempt', getMockTestForAttempt);

router.get('/career/questions', getCareerQuestions);

router.get('/boards', getBoards);
router.get('/boards/:slug', getBoardBySlug);

// Auth
// Per-IP caps (many students can share one IP: campus Wi-Fi, mobile carrier NAT), so they are generous.
// The strict protection is per phone number: a 30s cooldown between OTPs and 5 guesses per OTP.
const OTP_IP_LIMIT = Number(process.env.OTP_RATE_LIMIT_MAX) || 30;
router.post('/auth/otp/request', rateLimit({ windowMs: 10 * 60_000, max: OTP_IP_LIMIT, message: 'Too many OTP requests. Please try again later.' }), requestOtp);
router.post('/auth/otp/verify', rateLimit({ windowMs: 10 * 60_000, max: OTP_IP_LIMIT * 3, message: 'Too many attempts. Please try again later.' }), verifyOtpAndLogin);
router.post('/auth/login', passwordLogin);
router.post('/auth/refresh', rateLimit({ windowMs: 60_000, max: 30 }), refreshSession);
router.post('/auth/setup-admin', setupInitialAdmin);

// ================= PROTECTED ROUTES =================
router.get('/auth/me', authenticateToken, getMe);

// Leads & CRM
router.get('/leads', authenticateToken, requirePermission('leads.view', 'leads.view_all'), getLeads);
router.patch('/leads/:id/status', authenticateToken, requirePermission('leads.update'), updateLeadStatus);
router.post('/leads/:id/activity', authenticateToken, requirePermission('leads.update'), addLeadActivity);
router.get('/leads/assignees', authenticateToken, requirePermission('leads.assign'), getLeadAssignees);
router.patch('/leads/bulk-assign', authenticateToken, requirePermission('leads.assign'), bulkAssignLeads);
router.post('/leads/import', authenticateToken, requirePermission('leads.import'), importLeads);

// Colleges Management (Admin / Super Admin / Tenant-isolated College Rep)
router.post('/colleges', authenticateToken, requirePermission('colleges.create_delete'), createCollege);
router.put('/colleges/:id', authenticateToken, requirePermission('colleges.edit'), tenantIsolation, updateCollege);
router.delete('/colleges/:id', authenticateToken, requirePermission('colleges.create_delete'), deleteCollege);

// Courses Management (Admin / Super Admin)
router.post('/courses', authenticateToken, requirePermission('courses.manage'), createCourse);
router.put('/courses/:id', authenticateToken, requirePermission('courses.manage'), updateCourse);
router.delete('/courses/:id', authenticateToken, requirePermission('courses.manage'), deleteCourse);

// Academics & Attendance
router.get('/academic/attendance', authenticateToken, getAttendanceSummary);
router.post('/academic/attendance', authenticateToken, requirePermission('attendance.mark'), markAttendance);
router.get('/academic/results', authenticateToken, getStudentResults);

// Fees & Payments
router.get('/fees/ledger', authenticateToken, getStudentLedger);
router.post('/fees/pay', authenticateToken, payFee);
router.get('/fees/summary', authenticateToken, requirePermission('fees.view'), getAccountsSummary);

// Entrance Exams Management (Admin / Super Admin)
router.post('/exams', authenticateToken, requirePermission('exams.manage'), createExam);
router.put('/exams/:id', authenticateToken, requirePermission('exams.manage'), updateExam);
router.delete('/exams/:id', authenticateToken, requirePermission('exams.manage'), deleteExam);

// Scholarships Management (Admin / Super Admin)
router.post('/scholarships', authenticateToken, requirePermission('scholarships.manage'), createScholarship);
router.put('/scholarships/:id', authenticateToken, requirePermission('scholarships.manage'), updateScholarship);
router.delete('/scholarships/:id', authenticateToken, requirePermission('scholarships.manage'), deleteScholarship);

// Q&A Community
router.post('/questions', authenticateToken, createQuestion);
router.post('/questions/:id/answers', authenticateToken, addAnswer);
router.delete('/questions/:id', authenticateToken, requirePermission('moderation.manage'), deleteQuestion);

// College Reviews
router.post('/reviews', authenticateToken, createReview);
router.delete('/reviews/:id', authenticateToken, requirePermission('moderation.manage'), deleteReview);

// Predictor Cutoff Data Management (Admin / Super Admin)
router.post('/cutoffs', authenticateToken, requirePermission('cutoffs.manage'), createCutoff);
router.delete('/cutoffs/:id', authenticateToken, requirePermission('cutoffs.manage'), deleteCutoff);

// Common Application
router.post('/applications', authenticateToken, createApplication);
router.get('/applications/me', authenticateToken, getMyApplications);
router.get('/applications', authenticateToken, requirePermission('applications.view'), getAllApplications);
router.patch('/applications/:id/status', authenticateToken, requirePermission('applications.manage'), updateApplicationStatus);

// Multi-step admission flow (student) + staff actions
router.get('/applications/:id', authenticateToken, getApplication);
router.patch('/applications/:id/draft', authenticateToken, saveDraft);
router.post('/applications/:id/documents', authenticateToken, uploadDocument);
router.delete('/applications/:id/documents/:key', authenticateToken, deleteDocument);
router.get('/applications/:id/documents/:key/file', authenticateToken, downloadDocument);
router.patch('/applications/:id/documents/:key/status', authenticateToken, requirePermission('applications.manage'), setDocumentStatus);
router.post('/applications/:id/coupon', authenticateToken, applyCoupon);
router.post('/applications/:id/submit', authenticateToken, submitApplication);
router.post('/applications/:id/offer', authenticateToken, requirePermission('applications.manage'), issueOffer);
router.post('/applications/:id/offer/accept', authenticateToken, acceptOffer);
router.post('/applications/:id/demo-advance', authenticateToken, demoAdvance);
router.get('/applications/:id/payments', authenticateToken, listPayments);
router.post('/applications/:id/payments', authenticateToken, rateLimit({ windowMs: 60_000, max: 8 }), makePayment);
router.get('/my/payments', authenticateToken, myPayments);
router.get('/me/notification-preferences', authenticateToken, getNotificationPrefs);
router.patch('/me/notification-preferences', authenticateToken, updateNotificationPrefs);

// Articles / CMS Management (Admin / Super Admin)
router.post('/articles', authenticateToken, requirePermission('articles.manage'), createArticle);
router.put('/articles/:id', authenticateToken, requirePermission('articles.manage'), updateArticle);
router.delete('/articles/:id', authenticateToken, requirePermission('articles.manage'), deleteArticle);

// Notifications
router.get('/notifications', authenticateToken, getMyNotifications);
router.patch('/notifications/:id/read', authenticateToken, markNotificationRead);
router.patch('/notifications/read-all', authenticateToken, markAllNotificationsRead);

// Mock Tests
router.post('/mock-tests/:id/submit', authenticateToken, submitMockAttempt);
router.get('/mock-tests/me/attempts', authenticateToken, getMyAttempts);
router.post('/mock-tests', authenticateToken, requirePermission('exams.manage'), createMockTest);
router.delete('/mock-tests/:id', authenticateToken, requirePermission('exams.manage'), deleteMockTest);

// Career Compass
router.post('/career/assess', submitCareerAssessment);
router.get('/career/me', authenticateToken, getMyCareerAssessments);

// Partner Portal
router.get('/partner/stats', authenticateToken, authorizeRoles('partner'), getPartnerStats);

// College Rep real-data dashboard stats
router.get('/colleges-dashboard/stats', authenticateToken, requirePermission('colleges.dashboard'), getCollegeRepStats);

// Board Exam Module Management (Admin / Super Admin)
router.post('/boards', authenticateToken, requirePermission('boards.manage'), createBoard);
router.put('/boards/:id', authenticateToken, requirePermission('boards.manage'), updateBoard);
router.delete('/boards/:id', authenticateToken, requirePermission('boards.manage'), deleteBoard);

// Q&A Moderation (Admin / Super Admin / Moderator)
router.get('/admin/questions', authenticateToken, requirePermission('moderation.manage'), getAllQuestionsAdmin);
router.patch('/admin/questions/:id/status', authenticateToken, requirePermission('moderation.manage'), updateQuestionStatus);

// Review Moderation (Admin / Super Admin / Moderator)
router.get('/admin/reviews', authenticateToken, requirePermission('moderation.manage'), getAllReviewsAdmin);
router.patch('/admin/reviews/:id/status', authenticateToken, requirePermission('moderation.manage'), updateReviewStatus);

// Predictor Cutoff Data Management (Admin / Super Admin)
router.get('/cutoffs', authenticateToken, requirePermission('cutoffs.manage'), getCutoffs);
router.put('/cutoffs/:id', authenticateToken, requirePermission('cutoffs.manage'), updateCutoff);

// Super Admin: User & Role Management
router.get('/admin/users', authenticateToken, requirePermission('users.view'), getUsers);
router.get('/admin/roles', authenticateToken, requirePermission('users.view'), getRoles);
// Roles & permissions (Super Admin)
router.get('/admin/permissions', authenticateToken, requirePermission('users.view'), getPermissionCatalogue);
router.get('/admin/access-profiles', authenticateToken, requirePermission('users.view'), listProfiles);
router.post('/admin/access-profiles', authenticateToken, requirePermission('roles.manage'), createProfile);
router.put('/admin/access-profiles/:id', authenticateToken, requirePermission('roles.manage'), updateProfile);
router.delete('/admin/access-profiles/:id', authenticateToken, requirePermission('roles.manage'), deleteProfile);
router.post('/admin/users', authenticateToken, requirePermission('users.manage'), createUser);
router.patch('/admin/users/:id/role', authenticateToken, requirePermission('users.manage'), updateUserRole);
router.patch('/admin/users/:id/status', authenticateToken, requirePermission('users.manage'), updateUserStatus);
router.delete('/admin/users/:id', authenticateToken, requirePermission('users.manage'), deleteUser);

export default router;
