import React, { createContext, useContext, useState, useEffect } from 'react';
import { getMe, passwordLogin, verifyOtpAndLogin, storeTokens, clearTokens } from '../services/api';

const AuthContext = createContext();
const COMPARE_UNLOCK_KEY = 'shikhar360_compare_unlock';
const COMPARE_UNLOCK_DAYS = 90;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('shikhar360_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Colleges selected for comparison (max 4). Starts empty; adding one requires the enquiry form (see below).
  const [compareList, setCompareList] = useState([]);

  // Comparison is gated behind an enquiry form. The unlock lasts 90 days on this device.
  const [compareUnlocked, setCompareUnlocked] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COMPARE_UNLOCK_KEY) || 'null');
      return !!saved && Date.now() - saved.at < COMPARE_UNLOCK_DAYS * 86400000;
    } catch {
      return false;
    }
  });
  const [compareGate, setCompareGate] = useState({ open: false, pending: null });

  // Student quiz answers used for Best Match scores (kept on this device).
  const [preferences, setPreferencesState] = useState(() => {
    try {
      const saved = localStorage.getItem('shikhar360_prefs');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const setPreferences = (prefs) => {
    const next = prefs ? { ...prefs, completedAt: prefs.completedAt || new Date().toISOString() } : null;
    setPreferencesState(next);
    if (next) localStorage.setItem('shikhar360_prefs', JSON.stringify(next));
    else localStorage.removeItem('shikhar360_prefs');
  };

  const [counsellingModalOpen, setCounsellingModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedCity, setSelectedCity] = useState('Indore');
  const [cityModalOpen, setCityModalOpen] = useState(false);

  useEffect(() => {
    checkLoggedInUser();
  }, []);

  const checkLoggedInUser = async () => {
    const token = localStorage.getItem('shikhar360_token');
    if (!token) {
      setLoading(false);
      return;
    }
    const res = await getMe();
    if (res && res.success && res.user) {
      setUser(res.user);
    } else {
      clearTokens();
      setUser(null);
    }
    setLoading(false);
  };

  const handlePasswordLogin = async (identifier, password) => {
    const res = await passwordLogin(identifier, password);
    if (res.success && res.tokens?.accessToken) {
      storeTokens(res.tokens);
      setUser(res.user);
      return { success: true, user: res.user };
    }
    return { success: false, message: res.message || 'Login failed' };
  };

  const handleOtpLogin = async (phone, otp, fullName, roleName, password) => {
    const res = await verifyOtpAndLogin(phone, otp, fullName, roleName, password);
    if (res.success && res.tokens?.accessToken) {
      storeTokens(res.tokens);
      setUser(res.user);
      return { success: true, user: res.user };
    }
    return { success: false, message: res.message || 'Verification failed' };
  };

  // Does the logged-in user hold this permission? (Super Admin holds all of them.)
  const can = (key) => {
    if (!user) return false;
    if (Array.isArray(user.permissions)) return user.permissions.includes('*') || user.permissions.includes(key);
    // Older backend / demo role switcher: no permission list, fall back to the role.
    if (user.role === 'super_admin') return true;
    if (user.role === 'admin') return key !== 'users.view' && !key.startsWith('users.');
    return false;
  };

  const logout = () => {
    clearTokens();
    setUser(null);
  };

  const toggleWishlist = (college) => {
    setWishlist(prev => {
      const exists = prev.some(item => item.id === college.id);
      const updated = exists ? prev.filter(item => item.id !== college.id) : [...prev, college];
      localStorage.setItem('shikhar360_wishlist', JSON.stringify(updated));
      return updated;
    });
  };

  const removeFromCompare = (collegeId) => {
    setCompareList(prev => prev.filter(c => c.id !== collegeId));
  };

  const clearCompare = () => {
    setCompareList([]);
  };

  const addToCompare = (college) => {
    // Comparing is unlocked by submitting a quick enquiry form once. Until then, show the form and
    // remember which college the visitor wanted - it is added automatically after they submit.
    if (!compareUnlocked) {
      setCompareGate({ open: true, pending: college || null });
      return;
    }
    if (compareList.length >= 4) {
      alert('You can compare up to 4 colleges at a time.');
      return;
    }
    if (!compareList.some(c => c.id === college.id)) {
      setCompareList([...compareList, college]);
    }
  };

  const openCompareGate = () => setCompareGate({ open: true, pending: null });
  const closeCompareGate = () => setCompareGate({ open: false, pending: null });

  // Called after the enquiry form was submitted successfully.
  const unlockCompare = () => {
    const pending = compareGate.pending;
    localStorage.setItem(COMPARE_UNLOCK_KEY, JSON.stringify({ at: Date.now() }));
    setCompareUnlocked(true);
    setCompareGate({ open: false, pending: null });
    if (pending) setCompareList((list) => (list.length >= 4 || list.some((c) => c.id === pending.id) ? list : [...list, pending]));
  };

  // Demo switcher to test all 9 dashboards directly
  const switchRoleDemo = (roleName) => {
    const roleProfiles = {
      super_admin: { id: 1, fullName: 'Super Admin', email: 'superadmin@shikhar360.in', phone: '9999900001', role: 'super_admin' },
      admin: { id: 2, fullName: 'Admissions Admin', email: 'admin@shikhar360.in', phone: '9999900002', role: 'admin' },
      counsellor: { id: 3, fullName: 'Rajesh Sharma', email: 'counsellor@shikhar360.in', phone: '9999900003', role: 'counsellor' },
      college_rep: { id: 4, fullName: 'Amity University Rep', email: 'amity.rep@shikhar360.in', phone: '9999900004', role: 'college_rep', tenantId: 6, tenantCollege: { id: 6, name: 'Amity University', slug: 'amity-university' } },
      faculty: { id: 5, fullName: 'Prof. Deepak Verma', email: 'faculty@shikhar360.in', phone: '9999900005', role: 'faculty', tenantId: 6 },
      accounts: { id: 6, fullName: 'Sunil Mehta (Accounts)', email: 'accounts@shikhar360.in', phone: '9999900006', role: 'accounts', tenantId: 6 },
      student: { id: 7, fullName: 'Priya Sharma', email: 'student@shikhar360.in', phone: '9999999999', role: 'student', tenantId: 6 },
      parent: { id: 8, fullName: 'Mr. Ramesh Sharma (Parent)', email: 'parent@shikhar360.in', phone: '9999900008', role: 'parent', tenantId: 6 },
      partner: { id: 9, fullName: 'Vikram Patel (Partner)', email: 'partner@shikhar360.in', phone: '9999900009', role: 'partner' },
    };

    if (roleProfiles[roleName]) {
      setUser(roleProfiles[roleName]);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      loginWithPassword: handlePasswordLogin,
      loginWithOtp: handleOtpLogin,
      logout,
      can,
      switchRoleDemo,
      wishlist,
      toggleWishlist,
      compareList,
      setCompareList,
      addToCompare,
      compareUnlocked,
      compareGate,
      openCompareGate,
      closeCompareGate,
      unlockCompare,
      removeFromCompare,
      clearCompare,
      preferences,
      setPreferences,
      counsellingModalOpen,
      setCounsellingModalOpen,
      authModalOpen,
      setAuthModalOpen,
      selectedCity,
      setSelectedCity,
      cityModalOpen,
      setCityModalOpen
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
