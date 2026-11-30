import axios from 'axios';

// Backend location comes from VITE_API_URL (set at build time). Accepts "https://api.example.com" or
// "https://api.example.com/api". Empty -> same-origin "/api" in production, localhost in dev.
const rawApiUrl = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE = rawApiUrl
  ? (/\/api$/.test(rawApiUrl) ? rawApiUrl : `${rawApiUrl}/api`)
  : (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Shown when the request never reached the API (server down, wrong VITE_API_URL, no internet, CORS).
const NETWORK_ERROR = 'Cannot reach the server. Please check your internet connection (or that the backend is running) and try again.';
const TOKEN_KEY = 'shikhar360_token';
const REFRESH_KEY = 'shikhar360_refresh';

export const storeTokens = (tokens) => {
  if (tokens?.accessToken) localStorage.setItem(TOKEN_KEY, tokens.accessToken);
  if (tokens?.refreshToken) localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
};
export const clearTokens = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
};

// Attach token from localStorage if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Access tokens are short-lived (15 min). When one expires, quietly swap the refresh token for a new
// pair and replay the failed request once, so a long application / payment isn't interrupted.
let refreshing = null;
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    const expired = response && (response.status === 401 || (response.status === 403 && /expired|invalid/i.test(response.data?.message || '')));
    if (!config || config.__retried || !expired || !refreshToken || /\/auth\/(login|otp|refresh)/.test(config.url || '')) throw error;

    refreshing = refreshing || axios.post(`${API_BASE}/auth/refresh`, { refreshToken })
      .then((r) => { storeTokens(r.data.tokens); return r.data.tokens.accessToken; })
      .finally(() => { refreshing = null; });
    try {
      const token = await refreshing;
      config.__retried = true;
      config.headers.Authorization = `Bearer ${token}`;
      return api(config);
    } catch {
      clearTokens();   // refresh token is invalid/expired: the user has to log in again
      throw error;
    }
  }
);

export const getHomepageStats = async () => {
  try {
    const res = await api.get('/stats');
    return res.data;
  } catch (err) {
    return {
      success: true,
      stats: {
        colleges: '2,500+',
        universities: '1,200+',
        courses: '50,000+',
        studentsAssisted: '10 Lakh+',
        enquiriesThisMonth: '25,000+',
        expertCounsellors: '500+',
        yearsOfExperience: '15+'
      }
    };
  }
};

export const getColleges = async (params = {}) => {
  try {
    const res = await api.get('/colleges', { params });
    return res.data;
  } catch (err) {
    return { success: false, colleges: [] };
  }
};

export const getCollegeBySlug = async (slug) => {
  try {
    const res = await api.get(`/colleges/${slug}`);
    return res.data;
  } catch (err) {
    return { success: false, college: null };
  }
};

export const compareColleges = async (ids) => {
  try {
    const res = await api.get(`/compare?ids=${ids}`);
    return res.data;
  } catch (err) {
    return { success: false, colleges: [] };
  }
};

export const getCourses = async (params = {}) => {
  try {
    const res = await api.get('/courses', { params });
    return res.data;
  } catch (err) {
    return { success: false, courses: [] };
  }
};

export const getCourseBySlug = async (slug) => {
  try {
    const res = await api.get(`/courses/${slug}`);
    return res.data;
  } catch (err) {
    return { success: false, course: null };
  }
};

export const createCollege = async (data) => {
  try {
    const res = await api.post('/colleges', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create college' : NETWORK_ERROR) };
  }
};

export const updateCollege = async (id, data) => {
  try {
    const res = await api.put(`/colleges/${id}`, data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update college' : NETWORK_ERROR) };
  }
};

export const deleteCollege = async (id) => {
  try {
    const res = await api.delete(`/colleges/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to delete college' : NETWORK_ERROR) };
  }
};

export const createCourse = async (data) => {
  try {
    const res = await api.post('/courses', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create course' : NETWORK_ERROR) };
  }
};

export const updateCourse = async (id, data) => {
  try {
    const res = await api.put(`/courses/${id}`, data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update course' : NETWORK_ERROR) };
  }
};

export const deleteCourse = async (id) => {
  try {
    const res = await api.delete(`/courses/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to delete course' : NETWORK_ERROR) };
  }
};

// ============ Entrance Exams ============
export const getExams = async (params = {}) => {
  try {
    const res = await api.get('/exams', { params });
    return res.data;
  } catch (err) {
    return { success: false, exams: [] };
  }
};

export const getExamBySlug = async (slug) => {
  try {
    const res = await api.get(`/exams/${slug}`);
    return res.data;
  } catch (err) {
    return { success: false, exam: null };
  }
};

export const createExam = async (data) => {
  try {
    const res = await api.post('/exams', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create exam' : NETWORK_ERROR) };
  }
};

export const updateExam = async (id, data) => {
  try {
    const res = await api.put(`/exams/${id}`, data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update exam' : NETWORK_ERROR) };
  }
};

export const deleteExam = async (id) => {
  try {
    const res = await api.delete(`/exams/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to delete exam' : NETWORK_ERROR) };
  }
};

// ============ Scholarships ============
export const getScholarships = async (params = {}) => {
  try {
    const res = await api.get('/scholarships', { params });
    return res.data;
  } catch (err) {
    return { success: false, scholarships: [] };
  }
};

export const getScholarshipBySlug = async (slug) => {
  try {
    const res = await api.get(`/scholarships/${slug}`);
    return res.data;
  } catch (err) {
    return { success: false, scholarship: null };
  }
};

export const createScholarship = async (data) => {
  try {
    const res = await api.post('/scholarships', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create scholarship' : NETWORK_ERROR) };
  }
};

export const updateScholarship = async (id, data) => {
  try {
    const res = await api.put(`/scholarships/${id}`, data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update scholarship' : NETWORK_ERROR) };
  }
};

export const deleteScholarship = async (id) => {
  try {
    const res = await api.delete(`/scholarships/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to delete scholarship' : NETWORK_ERROR) };
  }
};

// ============ Q&A Community ============
export const getQuestions = async (params = {}) => {
  try {
    const res = await api.get('/questions', { params });
    return res.data;
  } catch (err) {
    return { success: false, questions: [] };
  }
};

export const getQuestionById = async (id) => {
  try {
    const res = await api.get(`/questions/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, question: null };
  }
};

export const postQuestion = async (data) => {
  try {
    const res = await api.post('/questions', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to post question' : NETWORK_ERROR) };
  }
};

export const postAnswer = async (questionId, body) => {
  try {
    const res = await api.post(`/questions/${questionId}/answers`, { body });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to post answer' : NETWORK_ERROR) };
  }
};

// ============ Articles / CMS ============
export const getArticles = async (params = {}) => {
  try {
    const res = await api.get('/articles', { params });
    return res.data;
  } catch (err) {
    return { success: false, articles: [] };
  }
};

export const getArticleBySlug = async (slug) => {
  try {
    const res = await api.get(`/articles/${slug}`);
    return res.data;
  } catch (err) {
    return { success: false, article: null };
  }
};

export const createArticle = async (data) => {
  try {
    const res = await api.post('/articles', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create article' : NETWORK_ERROR) };
  }
};

export const updateArticle = async (id, data) => {
  try {
    const res = await api.put(`/articles/${id}`, data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update article' : NETWORK_ERROR) };
  }
};

export const deleteArticle = async (id) => {
  try {
    const res = await api.delete(`/articles/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to delete article' : NETWORK_ERROR) };
  }
};

// ============ Notifications ============
export const getMyNotifications = async () => {
  try {
    const res = await api.get('/notifications');
    return res.data;
  } catch (err) {
    return { success: false, notifications: [], unreadCount: 0 };
  }
};

export const markNotificationRead = async (id) => {
  try {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

export const markAllNotificationsRead = async () => {
  try {
    const res = await api.patch('/notifications/read-all');
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

// ============ Mock Tests ============
export const getMockTests = async () => {
  try {
    const res = await api.get('/mock-tests');
    return res.data;
  } catch (err) {
    return { success: false, tests: [] };
  }
};

export const getMockTestForAttempt = async (id) => {
  try {
    const res = await api.get(`/mock-tests/${id}/attempt`);
    return res.data;
  } catch (err) {
    return { success: false, test: null };
  }
};

export const submitMockAttempt = async (id, answers, startedAt) => {
  try {
    const res = await api.post(`/mock-tests/${id}/submit`, { answers, startedAt });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to submit attempt' : NETWORK_ERROR) };
  }
};

export const getMyMockAttempts = async () => {
  try {
    const res = await api.get('/mock-tests/me/attempts');
    return res.data;
  } catch (err) {
    return { success: false, attempts: [] };
  }
};

// ============ Career Compass ============
export const getCareerQuestions = async () => {
  try {
    const res = await api.get('/career/questions');
    return res.data;
  } catch (err) {
    return { success: false, questions: [] };
  }
};

export const submitCareerAssessment = async (answers) => {
  try {
    const res = await api.post('/career/assess', { answers });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to process assessment' : NETWORK_ERROR) };
  }
};

export const getMyCareerAssessments = async () => {
  try {
    const res = await api.get('/career/me');
    return res.data;
  } catch (err) {
    return { success: false, assessments: [] };
  }
};

// ============ Partner Portal ============
export const getPartnerStats = async () => {
  try {
    const res = await api.get('/partner/stats');
    return res.data;
  } catch (err) {
    return { success: false, referredCount: 0, convertedCount: 0, commissionEarned: 0, leads: [] };
  }
};

// ============ College Predictor ============
export const predictColleges = async (examSlug, rank, category = 'General') => {
  try {
    const res = await api.get(`/predictor/${examSlug}`, { params: { rank, category } });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Prediction failed' : NETWORK_ERROR), results: [] };
  }
};

// ============ College Reviews ============
export const submitReview = async (data) => {
  try {
    const res = await api.post('/reviews', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to submit review' : NETWORK_ERROR) };
  }
};

// ============ Common Application ============
export const submitApplication = async (data) => {
  try {
    const res = await api.post('/applications', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to submit application' : NETWORK_ERROR) };
  }
};

export const getMyApplications = async () => {
  try {
    const res = await api.get('/applications/me');
    return res.data;
  } catch (err) {
    return { success: false, applications: [] };
  }
};

export const getAllApplications = async () => {
  try {
    const res = await api.get('/applications');
    return res.data;
  } catch (err) {
    return { success: false, applications: [] };
  }
};

export const updateApplicationStatus = async (id, status, remarks) => {
  try {
    const res = await api.patch(`/applications/${id}/status`, { status, remarks });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update application' : NETWORK_ERROR) };
  }
};

export const getTestimonials = async () => {
  try {
    const res = await api.get('/testimonials');
    return res.data;
  } catch (err) {
    return { success: false, testimonials: [] };
  }
};

export const submitLead = async (leadData) => {
  try {
    const res = await api.post('/leads', leadData);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to submit' : NETWORK_ERROR) };
  }
};

export const requestOtp = async (phone) => {
  try {
    const res = await api.post('/auth/otp/request', { phone });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Error sending OTP' : NETWORK_ERROR) };
  }
};

export const verifyOtpAndLogin = async (phone, otp, fullName, roleName, password) => {
  try {
    const res = await api.post('/auth/otp/verify', { phone, otp, fullName, roleName, password });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Verification failed' : NETWORK_ERROR) };
  }
};

export const passwordLogin = async (identifier, password) => {
  try {
    const res = await api.post('/auth/login', { identifier, password });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response ? (err.response.data?.message || 'Login failed') : NETWORK_ERROR };
  }
};

export const getMe = async () => {
  try {
    const res = await api.get('/auth/me');
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

export const getLeads = async (params = {}) => {
  try {
    const res = await api.get('/leads', { params });
    return res.data;
  } catch (err) {
    return { success: false, leads: [] };
  }
};

export const updateLeadStatus = async (id, status, remarks) => {
  try {
    const res = await api.patch(`/leads/${id}/status`, { status, remarks });
    return res.data;
  } catch (err) {
    return { success: false, message: 'Failed to update' };
  }
};

export const addLeadActivity = async (id, type, remarks) => {
  try {
    const res = await api.post(`/leads/${id}/activity`, { type, remarks });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to log activity' : NETWORK_ERROR) };
  }
};

export const bulkAssignLeads = async (leadIds, counsellorId) => {
  try {
    const res = await api.patch('/leads/bulk-assign', { leadIds, counsellorId });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to assign leads' : NETWORK_ERROR) };
  }
};

export const importLeads = async (leads) => {
  try {
    const res = await api.post('/leads/import', { leads });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to import leads' : NETWORK_ERROR) };
  }
};

export const getAttendanceSummary = async (studentId) => {
  try {
    const res = await api.get('/academic/attendance', { params: { studentId } });
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

export const getStudentResults = async (studentId) => {
  try {
    const res = await api.get('/academic/results', { params: { studentId } });
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

export const getStudentLedger = async (studentId) => {
  try {
    const res = await api.get('/fees/ledger', { params: { studentId } });
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

export const payFee = async (ledgerId, amount, paymentMethod) => {
  try {
    const res = await api.post('/fees/pay', { ledgerId, amount, paymentMethod });
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

export const getAccountsSummary = async () => {
  try {
    const res = await api.get('/fees/summary');
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

// ============ Super Admin: Users & Roles ============
export const getUsers = async (params = {}) => {
  try {
    const res = await api.get('/admin/users', { params });
    return res.data;
  } catch (err) {
    return { success: false, users: [] };
  }
};

export const getRoles = async () => {
  try {
    const res = await api.get('/admin/roles');
    return res.data;
  } catch (err) {
    return { success: false, roles: [] };
  }
};

export const createUser = async (data) => {
  try {
    const res = await api.post('/admin/users', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create user' : NETWORK_ERROR) };
  }
};

export const updateUserRole = async (id, roleName, tenantId, accessProfileId) => {
  try {
    const res = await api.patch(`/admin/users/${id}/role`, { roleName, tenantId, accessProfileId });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update role' : NETWORK_ERROR) };
  }
};

export const updateUserStatus = async (id, status) => {
  try {
    const res = await api.patch(`/admin/users/${id}/status`, { status });
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update status' : NETWORK_ERROR) };
  }
};

export const deleteUser = async (id) => {
  try {
    const res = await api.delete(`/admin/users/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to delete user' : NETWORK_ERROR) };
  }
};

// ============ Admin: Q&A Moderation ============
export const getAllQuestionsAdmin = async (params = {}) => {
  try {
    const res = await api.get('/admin/questions', { params });
    return res.data;
  } catch (err) {
    return { success: false, questions: [] };
  }
};

export const updateQuestionStatus = async (id, status) => {
  try {
    const res = await api.patch(`/admin/questions/${id}/status`, { status });
    return res.data;
  } catch (err) {
    return { success: false, message: 'Failed to update question status' };
  }
};

export const deleteQuestionAdmin = async (id) => {
  try {
    const res = await api.delete(`/questions/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: 'Failed to delete question' };
  }
};

// ============ Admin: Review Moderation ============
export const getAllReviewsAdmin = async (params = {}) => {
  try {
    const res = await api.get('/admin/reviews', { params });
    return res.data;
  } catch (err) {
    return { success: false, reviews: [] };
  }
};

export const updateReviewStatus = async (id, status) => {
  try {
    const res = await api.patch(`/admin/reviews/${id}/status`, { status });
    return res.data;
  } catch (err) {
    return { success: false, message: 'Failed to update review status' };
  }
};

export const deleteReviewAdmin = async (id) => {
  try {
    const res = await api.delete(`/reviews/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: 'Failed to delete review' };
  }
};

// ============ Admin: Predictor Cutoff Data ============
export const getCutoffs = async (params = {}) => {
  try {
    const res = await api.get('/cutoffs', { params });
    return res.data;
  } catch (err) {
    return { success: false, cutoffs: [] };
  }
};

export const createCutoff = async (data) => {
  try {
    const res = await api.post('/cutoffs', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create cutoff' : NETWORK_ERROR) };
  }
};

export const updateCutoff = async (id, data) => {
  try {
    const res = await api.put(`/cutoffs/${id}`, data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update cutoff' : NETWORK_ERROR) };
  }
};

export const deleteCutoff = async (id) => {
  try {
    const res = await api.delete(`/cutoffs/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: 'Failed to delete cutoff' };
  }
};

// ============ Board Exam Module ============
export const getBoards = async (params = {}) => {
  try {
    const res = await api.get('/boards', { params });
    return res.data;
  } catch (err) {
    return { success: false, boards: [] };
  }
};

export const getBoardBySlug = async (slug) => {
  try {
    const res = await api.get(`/boards/${slug}`);
    return res.data;
  } catch (err) {
    return { success: false, board: null };
  }
};

export const createBoard = async (data) => {
  try {
    const res = await api.post('/boards', data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to create board' : NETWORK_ERROR) };
  }
};

export const updateBoard = async (id, data) => {
  try {
    const res = await api.put(`/boards/${id}`, data);
    return res.data;
  } catch (err) {
    return { success: false, message: err.response?.data?.message || (err.response ? 'Failed to update board' : NETWORK_ERROR) };
  }
};

export const deleteBoard = async (id) => {
  try {
    const res = await api.delete(`/boards/${id}`);
    return res.data;
  } catch (err) {
    return { success: false, message: 'Failed to delete board' };
  }
};

// ============ College Rep: Real Dashboard Stats ============
export const getCollegeRepStats = async () => {
  try {
    const res = await api.get('/colleges-dashboard/stats');
    return res.data;
  } catch (err) {
    return { success: false };
  }
};

// ============ Admission flow: applications, documents, offers, payments ============
const wrap = (fn) => async (...args) => {
  try {
    const res = await fn(...args);
    return res.data;
  } catch (err) {
    return err.response?.data || { success: false, message: 'Network error. Please try again.' };
  }
};

// Roles & permissions (Super Admin)
export const getPermissionCatalogue = wrap(() => api.get('/admin/permissions'));
export const getAccessProfiles = wrap(() => api.get('/admin/access-profiles'));
export const createAccessProfile = wrap((body) => api.post('/admin/access-profiles', body));
export const updateAccessProfile = wrap((id, body) => api.put(`/admin/access-profiles/${id}`, body));
export const deleteAccessProfile = wrap((id) => api.delete(`/admin/access-profiles/${id}`));
// Team members a lead can be assigned to
export const getLeadAssignees = wrap(() => api.get('/leads/assignees'));

// Program Finder: programs (course + college) for a group: pg | ug | certificate | executive | doctorate
export const getPrograms = wrap((params = {}) => api.get('/programs', { params }));

export const startApplication = wrap((collegeId, courseId) => api.post('/applications', { collegeId, courseId }));
export const getApplication = wrap((id) => api.get(`/applications/${id}`));
export const saveApplicationStep = wrap((id, step, data, partial = false) => api.patch(`/applications/${id}/draft`, { step, data, partial }));
export const uploadApplicationDocument = wrap((id, payload) => api.post(`/applications/${id}/documents`, payload));
export const deleteApplicationDocument = wrap((id, key) => api.delete(`/applications/${id}/documents/${key}`));
export const applyApplicationCoupon = wrap((id, code) => api.post(`/applications/${id}/coupon`, { code }));
export const submitApplicationFinal = wrap((id, declaration) => api.post(`/applications/${id}/submit`, { declaration }));
export const acceptApplicationOffer = wrap((id) => api.post(`/applications/${id}/offer/accept`));
export const getApplicationPayments = wrap((id) => api.get(`/applications/${id}/payments`));
export const payApplication = wrap((id, body) => api.post(`/applications/${id}/payments`, body));
export const getMyPayments = wrap(() => api.get('/my/payments'));
export const demoAdvanceApplication = wrap((id) => api.post(`/applications/${id}/demo-advance`));
export const getNotificationsByChannel = wrap((channel = 'all', limit = 50) => api.get('/notifications', { params: { channel, limit } }));
export const getNotificationPrefs = wrap(() => api.get('/me/notification-preferences'));
export const saveNotificationPrefs = wrap((prefs) => api.patch('/me/notification-preferences', prefs));

// Documents need the bearer token, so they're fetched as a blob and shown through an object URL.
export const fetchApplicationDocumentBlob = async (id, key) => {
  try {
    const res = await api.get(`/applications/${id}/documents/${key}/file`, { responseType: 'blob' });
    return res.data;
  } catch {
    return null;
  }
};

export default api;
