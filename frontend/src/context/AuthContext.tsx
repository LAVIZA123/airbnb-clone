'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api';
import type { DemoUser } from '@/types/api';

interface AuthContextValue {
  user: DemoUser | null;
  demoUsers: DemoUser[];
  loading: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  switchUser: (userId: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<DemoUser | null>(null);
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const [meRes, usersRes] = await Promise.all([
        apiClient.getMe(),
        apiClient.getDemoUsers(),
      ]);
      setUser(meRes.user);
      setDemoUsers(usersRes.users);
    } catch {
      // Backend might still be booting during initial SSR hydration; keep graceful state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const switchUser = useCallback(async (userId: string) => {
    const res = await apiClient.demoLogin(userId);
    setUser(res.user);
    setAuthModalOpen(false);
    toast.success(`Signed in as ${res.user.name} (${res.user.role})`, {
      description: 'Demonstration account switched.',
    });
  }, []);

  const logout = useCallback(async () => {
    await apiClient.logout();
    setUser(null);
    toast.info('Signed out of demo session.');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        demoUsers,
        loading,
        authModalOpen,
        setAuthModalOpen,
        switchUser,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
