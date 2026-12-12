import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/api';
import { disconnectSocket } from '../services/socketService';
import {
  changePasswordRequest,
  fetchMeRequest,
  loginRequest,
  logoutRequest,
  registerPatientRequest,
  updateMeRequest,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const applySessionPayload = useCallback((data) => {
    setUser(data?.user || null);
    setProfile(data?.profile || null);
    setPermissions(data?.permissions || []);
  }, []);

  const clearSession = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setProfile(null);
    setPermissions([]);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      clearSession();
      setLoading(false);
      return null;
    }

    try {
      const response = await fetchMeRequest();
      applySessionPayload(response.data);
      return response.data;
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [applySessionPayload, clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(
    async (credentials) => {
      const response = await loginRequest(credentials);
      setStoredToken(response.data.token);
      applySessionPayload(response.data);
      return response.data;
    },
    [applySessionPayload]
  );

  const registerPatient = useCallback(
    async (payload) => {
      const response = await registerPatientRequest(payload);
      setStoredToken(response.data.token);
      applySessionPayload(response.data);
      return response.data;
    },
    [applySessionPayload]
  );

  const updateProfile = useCallback(
    async (payload) => {
      const response = await updateMeRequest(payload);
      applySessionPayload(response.data);
      return response.data;
    },
    [applySessionPayload]
  );

  const changePasswordAndRefresh = useCallback(
    async (payload) => {
      const response = await changePasswordRequest(payload);
      if (response?.data?.user) {
        applySessionPayload(response.data);
        return response.data;
      }
      return refreshProfile();
    },
    [applySessionPayload, refreshProfile]
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await logoutRequest();
      }
    } catch {
      // Proceed with local session clear even if server unreachable
    } finally {
      disconnectSocket();
      clearSession();
    }
  }, [clearSession]);

  const value = {
    user,
    profile,
    permissions,
    isAuthenticated: Boolean(user),
    mustChangePassword: Boolean(user?.mustChangePassword),
    loading,
    login,
    registerPatient,
    updateProfile,
    changePasswordAndRefresh,
    refreshProfile,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
