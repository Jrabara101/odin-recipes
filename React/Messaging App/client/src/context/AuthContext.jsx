import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi, getStoredToken, presenceApi, profileApi, setStoredToken } from '../api/client';
import { AuthContext } from './authContext';

const HEARTBEAT_INTERVAL_MS = 30000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return undefined;

    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then((data) => {
        setUser(data.user);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => {
        setInitializing(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!user) return undefined;

    const sendHeartbeat = () => {
      if (document.visibilityState === 'hidden') return;
      presenceApi.heartbeat().catch(() => {
        // Ignore transient network errors on background heartbeat
      });
    };

    const timer = window.setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user]);

  const login = useCallback(async ({ identifier, password }) => {
    const data = await authApi.login({ identifier, password });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session even if server is unreachable
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (updates) => {
    const data = await profileApi.update(updates);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      initializing,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
      setUser,
    }),
    [user, initializing, login, register, logout, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
