import React, { createContext, useState, useEffect, useContext, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import apiClient from '../config/apiClient';
import { toast } from 'react-hot-toast';

// Create the auth context
const AuthContext = createContext(null);

const ACCESS_TOKEN_KEY = 'accessToken';
// Show the "keep me signed in" prompt 2 minutes before the access token expires.
// (Background tabs throttle timers to ~1/minute, so this also checks on focus.)
const EXPIRY_WARNING_MS = 2 * 60 * 1000;

// Custom hook to use the auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Read the exp claim (ms since epoch) from a JWT without verifying it.
const getTokenExpiry = (token) => {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = JSON.parse(atob(padded));
    return typeof json.exp === 'number' ? json.exp * 1000 : null;
  } catch (_) {
    return null;
  }
};

// Set the Authorization header on an axios request config.
const setAuthHeader = (config, token) => {
  if (!config.headers) config.headers = {};
  if (typeof config.headers.set === 'function') {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
};

// A refresh failure is a definite session failure only on 401.
// Network errors, timeouts, 5xx and CSRF/403 issues are transient and must not
// log the user out or discard their work.
const isInvalidRefreshError = (error) => error?.response?.status === 401;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessToken, setAccessToken] = useState(() => {
    try {
      return localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch (_) {
      return null;
    }
  });
  // null | { mode: 'warning', expiresAt } | { mode: 'reauth' }
  const [sessionPrompt, setSessionPrompt] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Refs let async handlers and interceptors read current values without stale closures.
  const authRef = useRef({ isAuthenticated: false, token: accessToken });
  const refreshPromiseRef = useRef(null);
  const reauthPromiseRef = useRef(null);
  const reauthResolveRef = useRef(null);

  const applyAccessToken = useCallback((token) => {
    authRef.current.token = token || null;
    try {
      if (token) {
        localStorage.setItem(ACCESS_TOKEN_KEY, token);
      } else {
        localStorage.removeItem(ACCESS_TOKEN_KEY);
      }
    } catch (_) {
      // localStorage unavailable (private mode) — in-memory state still works
    }

    if (token) {
      apiClient.axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete apiClient.axiosInstance.defaults.headers.common['Authorization'];
    }
    setAccessToken(token || null);
  }, []);

  const finishReauth = useCallback((success) => {
    const resolve = reauthResolveRef.current;
    reauthResolveRef.current = null;
    reauthPromiseRef.current = null;
    if (resolve) resolve(success);
  }, []);

  const handleLogout = useCallback(async (showMessage = true, options = {}) => {
    const wasAuthenticated = authRef.current.isAuthenticated;

    try {
      // Call logout API to invalidate token on server
      if (wasAuthenticated && !options.skipApi) {
        // Call logout API to invalidate token on server. Keep the wait short:
        // a slow/unreachable server must not trap the user in the app.
        await apiClient.post('/api/auth/logout', undefined, { timeout: 5000 });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      finishReauth(false);
      applyAccessToken(null);
      authRef.current.isAuthenticated = false;
      authRef.current.user = null;
      setUser(null);
      setIsAuthenticated(false);
      setSessionPrompt(null);

      if (showMessage) {
        toast.success('Logged out successfully');
      }

      navigate('/login');
    }
  }, [applyAccessToken, finishReauth, navigate]);

  // Single-flight token refresh: all concurrent 401s share one refresh request.
  const refreshSession = useCallback(async () => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const response = await apiClient.post('/api/auth/refresh', undefined, { timeout: 15000 });
        if (!response?.accessToken) {
          throw new Error('No access token returned');
        }
        applyAccessToken(response.accessToken);
        setSessionPrompt((prev) => (prev && prev.mode === 'warning' ? null : prev));
        return response.accessToken;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = promise;
    return promise;
  }, [applyAccessToken]);

  // Ask the user to sign in again without navigating away from the current page.
  const requestReauth = useCallback(() => {
    if (reauthPromiseRef.current) {
      return reauthPromiseRef.current;
    }
    setSessionPrompt({ mode: 'reauth' });
    const promise = new Promise((resolve) => {
      reauthResolveRef.current = resolve;
    });
    reauthPromiseRef.current = promise;
    return promise;
  }, []);

  // Check if user is already logged in on initial load
  useEffect(() => {
    let cancelled = false;

    const checkAuthStatus = async () => {
      try {
        const token = localStorage.getItem(ACCESS_TOKEN_KEY);

        if (token) {
          applyAccessToken(token);

          // Fetch current user profile (the 401 interceptor will refresh if needed)
          const response = await apiClient.get('/api/auth/me');

          if (cancelled) return;

          if (response.user) {
            setUser(response.user);
            authRef.current.user = response.user;
            setIsAuthenticated(true);
            authRef.current.isAuthenticated = true;
          } else {
            // Clear invalid data
            await handleLogout(false, { skipApi: true });
          }
        }
      } catch (error) {
        if (cancelled) return;
        console.error('Error checking auth status:', error);
        if (error?.response?.status === 401) {
          // Token and refresh are definitively invalid: clear local state.
          await handleLogout(false, { skipApi: true });
        } else {
          // Server/network hiccup: keep the stored token so a retry can recover
          // instead of forcing the user to log in again.
          toast.error('Could not verify your session. Please check your connection and refresh.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    checkAuthStatus();
    return () => {
      cancelled = true;
    };
  }, [applyAccessToken, handleLogout]);

  // Setup axios interceptor for token refresh
  useEffect(() => {
    const interceptor = apiClient.axiosInstance.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error?.config;
        if (!originalRequest) {
          return Promise.reject(error);
        }

        const url = typeof originalRequest.url === 'string' ? originalRequest.url : '';
        const isAuthEndpoint =
          url.includes('/auth/login') ||
          url.includes('/auth/refresh') ||
          url.includes('/auth/logout');

        // Only handle 401 once per request, and never for auth endpoints
        if (
          error.response?.status !== 401 ||
          originalRequest._retry ||
          isAuthEndpoint
        ) {
          return Promise.reject(error);
        }

        originalRequest._retry = true;

        // A re-login is already in progress: wait for it instead of sending
        // more doomed refresh requests.
        if (reauthPromiseRef.current) {
          const reauthenticated = await requestReauth();
          if (reauthenticated && authRef.current.token) {
            setAuthHeader(originalRequest, authRef.current.token);
            return apiClient.axiosInstance(originalRequest);
          }
          return Promise.reject(error);
        }

        try {
          const newToken = await refreshSession();
          setAuthHeader(originalRequest, newToken);
          return apiClient.axiosInstance(originalRequest);
        } catch (refreshError) {
          if (isInvalidRefreshError(refreshError)) {
            if (authRef.current.isAuthenticated) {
              // Session really expired: keep the page mounted, ask for login
              // in-place, then retry the original request with the new token.
              const reauthenticated = await requestReauth();
              if (reauthenticated && authRef.current.token) {
                setAuthHeader(originalRequest, authRef.current.token);
                return apiClient.axiosInstance(originalRequest);
              }
              return Promise.reject(refreshError);
            }

            // Stale token on initial load while not yet authenticated
            await handleLogout(false, { skipApi: true });
            return Promise.reject(refreshError);
          }

          // Transient failure (network/5xx): keep the session and let the
          // caller show a retryable error instead of logging the user out.
          return Promise.reject(refreshError);
        }
      }
    );

    return () => {
      // Clean up interceptor on unmount
      apiClient.axiosInstance.interceptors.response.eject(interceptor);
    };
  }, [refreshSession, requestReauth, handleLogout]);

  // Warn the user shortly before the access token expires. The actual refresh
  // happens when they click "Keep me signed in" (or automatically on the next
  // request if they ignore the prompt).
  useEffect(() => {
    if (!isAuthenticated || !accessToken) return undefined;

    const expiresAt = getTokenExpiry(accessToken);
    if (!expiresAt) return undefined;

    const warnAt = expiresAt - EXPIRY_WARNING_MS;
    let timerId = null;

    const evaluate = () => {
      const now = Date.now();
      if (now >= warnAt) {
        setSessionPrompt((prev) => {
          if (prev?.mode === 'reauth') return prev;
          if (prev?.mode === 'warning' && prev.expiresAt === expiresAt) return prev;
          return { mode: 'warning', expiresAt };
        });
        return;
      }
      // Re-check at least once a minute so sleep/throttling cannot skip the warning
      timerId = window.setTimeout(evaluate, Math.min(Math.max(warnAt - now, 1000), 60000));
    };

    evaluate();

    const handleResume = () => {
      if (document.visibilityState !== 'visible') return;
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      evaluate();
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      if (timerId) clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [isAuthenticated, accessToken]);

  // Allow the user to dismiss the pre-expiry warning without logging out.
  // The session will still be renewed automatically on the next request.
  const dismissSessionPrompt = useCallback(() => {
    setSessionPrompt((prev) => (prev?.mode === 'warning' ? null : prev));
  }, []);

  // Called by the expiry prompt's "Keep me signed in" button.
  const keepSessionAlive = useCallback(async () => {
    try {
      await refreshSession();
      return { success: true };
    } catch (error) {
      if (isInvalidRefreshError(error)) {
        setSessionPrompt({ mode: 'reauth' });
        return { success: false, requiresReauth: true };
      }
      return {
        success: false,
        message: error?.message || 'Could not reach the server. Please try again.'
      };
    }
  }, [refreshSession]);

  // Called by the in-place re-login modal. Does not navigate away.
  const submitReauth = useCallback(async (email, password) => {
    try {
      const response = await apiClient.post('/api/auth/login', { email, password });

      if (!response?.accessToken) {
        return { success: false, message: 'Sign in failed. Please try again.' };
      }

      applyAccessToken(response.accessToken);
      setUser(response.user);
      authRef.current.user = response.user;
      setIsAuthenticated(true);
      authRef.current.isAuthenticated = true;
      setSessionPrompt(null);
      finishReauth(true);
      toast.success('Signed in');
      return { success: true };
    } catch (error) {
      console.error('Re-authentication error:', error);
      let message = error?.message || 'Sign in failed. Please try again.';
      if (error?.response?.status === 401) {
        message = 'Invalid email or password';
      } else if (error?.response?.status === 429) {
        message = 'Too many login attempts. Please try again later.';
      }
      return { success: false, message };
    }
  }, [applyAccessToken, finishReauth]);

  const handleLogin = useCallback(async (email, password) => {
    try {
      setLoading(true);

      const response = await apiClient.post('/api/auth/login', { email, password });

      if (response.accessToken) {
        applyAccessToken(response.accessToken);
        setUser(response.user);
        authRef.current.user = response.user;
        setIsAuthenticated(true);
        authRef.current.isAuthenticated = true;
        setSessionPrompt(null);

        toast.success('Logged in successfully');

        // Redirect to intended page (including query/hash) or dashboard
        const from = location.state?.from;
        const redirectTo = from?.pathname
          ? `${from.pathname}${from.search || ''}${from.hash || ''}`
          : '/';
        navigate(redirectTo);

        return true;
      }

      return false;
    } catch (error) {
      console.error('Login error:', error);

      const errorMessage = error.message || 'Failed to login. Please try again.';

      if (error.response?.status === 401) {
        toast.error('Invalid email or password');
      } else if (error.response?.status === 429) {
        toast.error('Too many login attempts. Please try again later.');
      } else {
        toast.error(errorMessage);
      }

      return false;
    } finally {
      setLoading(false);
    }
  }, [applyAccessToken, navigate, location.state]);

  const handleRegister = useCallback(async (userData) => {
    try {
      setLoading(true);

      const response = await apiClient.post('/api/auth/register', userData);

      if (response.accessToken) {
        applyAccessToken(response.accessToken);
        setUser(response.user);
        authRef.current.user = response.user;
        setIsAuthenticated(true);
        authRef.current.isAuthenticated = true;
        setSessionPrompt(null);

        toast.success('Account created successfully');
        navigate('/');

        return true;
      }

      return false;
    } catch (error) {
      console.error('Registration error:', error);

      const errorMessage = error.message || 'Failed to register. Please try again.';

      if (error.response?.status === 409) {
        toast.error('Email already in use. Please try a different email or login.');
      } else if (error.response?.status === 429) {
        toast.error('Too many registration attempts. Please try again later.');
      } else {
        toast.error(errorMessage);
      }

      return false;
    } finally {
      setLoading(false);
    }
  }, [applyAccessToken, navigate]);

  // Check if user has admin role
  const isAdmin = () => {
    return user?.role === 'admin';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        isAuthenticated,
        isAdmin,
        login: handleLogin,
        register: handleRegister,
        logout: handleLogout,
        sessionPrompt,
        dismissSessionPrompt,
        keepSessionAlive,
        submitReauth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
