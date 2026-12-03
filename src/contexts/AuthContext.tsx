import { type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  type PublicUser,
  refreshSessionToken,
  registerUser,
} from '../services/api';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearAuthTokens,
  getAccessToken,
} from '../services/authStorage';
import { AuthContext } from './authContext';

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => {
      window.removeEventListener(
        AUTH_SESSION_EXPIRED_EVENT,
        handleSessionExpired,
      );
    };
  }, []);

  // Silent refresh no boot via cookie HttpOnly (restaura sessão em novas abas e reloads)
  useEffect(() => {
    let active = true;

    const bootstrapSession = async () => {
      try {
        const token = getAccessToken() ?? (await refreshSessionToken());
        if (!token) {
          if (active) setUser(null);
          return;
        }
        const profile = await fetchCurrentUser();
        if (active) {
          setUser(profile);
        }
      } catch {
        if (active) {
          clearAuthTokens(false);
          setUser(null);
        }
      } finally {
        if (active) {
          setIsBootstrapping(false);
        }
      }
    };

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      const response = await loginUser(input);
      setUser(response.user);
      setIsBootstrapping(false);
    },
    [],
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      organizationName?: string;
      inviteToken?: string;
    }) => {
      const response = await registerUser(input);
      setUser(response.user);
      setIsBootstrapping(false);
    },
    [],
  );

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await fetchCurrentUser();
    setUser(profile);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isBootstrapping,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
