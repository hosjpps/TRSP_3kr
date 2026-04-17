"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api, type UserPublic } from "./api";

interface AuthState {
  token: string | null;
  user: UserPublic | null;
  loading: boolean;
  error: string | null;
  login: (username: string, password: string) => Promise<void>;
  register: (
    username: string,
    password: string,
    role: "admin" | "user" | "guest",
  ) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

const TOKEN_KEY = "kr3.jwt";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMe = useCallback(async (jwt: string) => {
    try {
      const me = await api.me(jwt);
      setUser(me);
    } catch {
      setUser(null);
      setToken(null);
      localStorage.removeItem(TOKEN_KEY);
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) {
      setToken(stored);
      loadMe(stored).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [loadMe]);

  const login = useCallback(
    async (username: string, password: string) => {
      setError(null);
      try {
        const { access_token } = await api.login(username, password);
        localStorage.setItem(TOKEN_KEY, access_token);
        setToken(access_token);
        await loadMe(access_token);
      } catch (e: any) {
        setError(e?.detail ?? "Login failed");
        throw e;
      }
    },
    [loadMe],
  );

  const register = useCallback(
    async (
      username: string,
      password: string,
      role: "admin" | "user" | "guest",
    ) => {
      setError(null);
      try {
        await api.register(username, password, role);
      } catch (e: any) {
        setError(e?.detail ?? "Registration failed");
        throw e;
      }
    },
    [],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    if (token) await loadMe(token);
  }, [token, loadMe]);

  const value = useMemo(
    () => ({ token, user, loading, error, login, register, logout, refresh }),
    [token, user, loading, error, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
