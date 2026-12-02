"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { UserRole } from "@/lib/constants";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  setUser: (user: AuthUser | null) => void;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const authSeqRef = useRef(0);
  const refreshAbortRef = useRef<AbortController | null>(null);

  const invalidateAuthRefresh = useCallback(() => {
    authSeqRef.current += 1;
    if (refreshAbortRef.current) {
      refreshAbortRef.current.abort();
      refreshAbortRef.current = null;
    }
  }, []);

  const setUser = useCallback(
    (nextUser: AuthUser | null) => {
      invalidateAuthRefresh();
      setUserState(nextUser);
      setLoading(false);
    },
    [invalidateAuthRefresh]
  );

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    invalidateAuthRefresh();
    const seq = authSeqRef.current;
    const controller = new AbortController();
    refreshAbortRef.current = controller;

    try {
      const res = await fetch("/api/auth/me", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (seq !== authSeqRef.current || controller.signal.aborted) {
        return null;
      }
      if (!res.ok) {
        setUserState(null);
        return null;
      }
      const data = await res.json().catch(() => null);
      if (seq !== authSeqRef.current || controller.signal.aborted) {
        return null;
      }
      const nextUser: AuthUser | null = data?.user ?? null;
      setUserState(nextUser);
      return nextUser;
    } catch {
      if (seq !== authSeqRef.current || controller.signal.aborted) {
        return null;
      }
      setUserState(null);
      return null;
    } finally {
      if (refreshAbortRef.current === controller) {
        refreshAbortRef.current = null;
      }
      if (seq === authSeqRef.current && !controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [invalidateAuthRefresh]);

  useEffect(() => {
    void refreshUser();
    return () => {
      invalidateAuthRefresh();
    };
  }, [refreshUser, invalidateAuthRefresh]);

  const logout = useCallback(async () => {
    invalidateAuthRefresh();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      invalidateAuthRefresh();
      setUserState(null);
      setLoading(false);
    }
  }, [invalidateAuthRefresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      setUser,
      refreshUser,
      logout,
    }),
    [user, loading, setUser, refreshUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
