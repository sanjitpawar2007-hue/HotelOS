import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { RoleCode } from '@hotelos/shared';
import { apiRequest, isDemoPreviewEnabled } from '../lib/apiClient';
import { isSupabaseConfigured, supabaseClient } from '../lib/supabaseClient';

export interface StaffProfile {
  userId: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  memberId: string | null;
  restaurantId: string | null;
  roleCode: RoleCode | null;
}

interface AuthContextValue {
  loading: boolean;
  profile: StaffProfile | null;
  error: string | null;
  isDemoPreviewMode: boolean;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshProfile = useCallback(async () => {
    if (!supabaseClient) {
      setProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data } = await supabaseClient.auth.getSession();
      if (!data.session) {
        setProfile(null);
        return;
      }
      const res = await apiRequest<{ profile: StaffProfile }>('/auth/staff-profile', {
        auth: 'staff',
      });
      setProfile(res.profile);
    } catch (err) {
      setProfile(null);
      setError(err instanceof Error ? err.message : 'Could not verify staff role');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabaseClient) return;
    void refreshProfile();
    const { data: sub } = supabaseClient.auth.onAuthStateChange(() => {
      void refreshProfile();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshProfile]);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      if (!supabaseClient) {
        throw new Error('Supabase Auth is not configured in environment variables.');
      }
      const { error: authErr } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
      });
      if (authErr) throw new Error(authErr.message);
      await refreshProfile();
    },
    [refreshProfile],
  );

  const signOut = useCallback(async () => {
    if (supabaseClient) {
      await supabaseClient.auth.signOut();
    }
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        loading,
        profile,
        error,
        isDemoPreviewMode: isDemoPreviewEnabled || !isSupabaseConfigured,
        signInWithPassword,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useStaffAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useStaffAuth must be used within AuthProvider');
  return ctx;
}
