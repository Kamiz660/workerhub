"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import {
  getCurrentUser,
  logIn,
  signUp,
  logOut,
  UserProfile,
} from "@/features/auth/auth-service";
import { getMyWorkerListing } from "@/lib/workers-api";
import { EVENTS } from "@/lib/constants";
import type { AccountType, Worker } from "@/lib/types";

export interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  myWorker?: Worker | null;
  refreshMyWorker?: () => Promise<Worker | null>;
  login: (email: string, password: string) => ReturnType<typeof logIn>;
  signup: (
    name: string,
    email: string,
    password: string,
    accountType?: AccountType
  ) => ReturnType<typeof signUp>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [myWorker, setMyWorker] = useState<Worker | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMyWorker = useCallback(async (profile: UserProfile | null) => {
    if (!profile || profile.accountType !== "worker") {
      setMyWorker(null);
      return null;
    }
    try {
      const listing = await getMyWorkerListing();
      setMyWorker(listing);
      return listing;
    } catch {
      setMyWorker(null);
      return null;
    }
  }, []);

  const refreshMyWorker = useCallback(async () => {
    return loadMyWorker(user);
  }, [loadMyWorker, user]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const currentUser = await getCurrentUser();
        if (active) {
          setUser(currentUser);
          if (currentUser?.accountType === "worker") {
            await loadMyWorker(currentUser);
          }
        }
      } catch {
        if (active) {
          setUser(null);
          setMyWorker(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, [loadMyWorker]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onWorkerChanged = () => {
      void loadMyWorker(user);
    };
    window.addEventListener(EVENTS.WORKER_ADDED, onWorkerChanged);
    window.addEventListener(EVENTS.WORKER_UPDATED, onWorkerChanged);
    return () => {
      window.removeEventListener(EVENTS.WORKER_ADDED, onWorkerChanged);
      window.removeEventListener(EVENTS.WORKER_UPDATED, onWorkerChanged);
    };
  }, [loadMyWorker, user]);

  const triggerOnboardingIfNeeded = async (profile: UserProfile) => {
    if (profile.accountType !== "worker") return;
    const listing = await loadMyWorker(profile);
    if (!listing && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(EVENTS.OPEN_ADD_WORKER_MODAL));
    }
  };

  const handleLogin = async (email: string, password: string) => {
    const result = await logIn({ email, password });
    if (result.success) {
      setUser(result.user);
      await triggerOnboardingIfNeeded(result.user);
    }
    return result;
  };

  const handleSignup = async (
    name: string,
    email: string,
    password: string,
    accountType: AccountType = "customer"
  ) => {
    const result = await signUp({ name, email, password, accountType });
    if (result.success && !result.requiresConfirmation) {
      setUser(result.user);
      await triggerOnboardingIfNeeded(result.user);
    }
    return result;
  };

  const handleLogout = async () => {
    await logOut();
    setUser(null);
    setMyWorker(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        myWorker,
        refreshMyWorker,
        login: handleLogin,
        signup: handleSignup,
        logout: handleLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function useOptionalAuth(): AuthContextValue | undefined {
  return useContext(AuthContext);
}
