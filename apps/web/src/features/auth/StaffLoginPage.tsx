import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, LogOut } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { useStaffAuth } from '../../state/AuthContext';
import { BrandLogo } from '../../components/ui/EmptyState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DemoDataBadge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export function StaffLoginPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { profile, isDemoPreviewMode, signInWithPassword, signOut } = useStaffAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const routeForRole = (role: string | null, isSuperAdmin: boolean) => {
    if (isSuperAdmin || role === 'super_admin') return '/super-admin';
    if (role === 'chef') return '/kitchen';
    if (role === 'waiter') return '/waiter';
    if (role === 'restaurant_admin' || role === 'hotel_admin') return '/admin';
    return '/manager';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isSupabaseConfigured) {
      pushToast({
        tone: 'warning',
        title: 'Supabase Auth not configured',
        description:
          'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable live staff authentication.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await signInWithPassword(email.trim(), password);
      pushToast({
        tone: 'info',
        title: 'Signed in with Supabase Auth',
        description: 'Session active.',
      });
      navigate('/manager');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      setErrorMsg(msg);
      pushToast({ tone: 'error', title: 'Authentication failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-ivory p-4">
      <div className="w-full max-w-md space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to SmartServe Hub
        </Link>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <BrandLogo />
            {isDemoPreviewMode ? <DemoDataBadge label="AUTH PREVIEW" /> : null}
          </div>

          <h1 className="mt-5 font-display text-xl font-extrabold text-brand-ink">
            Hospitality Staff Sign-In
          </h1>
          <p className="mt-1 text-xs text-brand-muted">
            {isSupabaseConfigured
              ? 'Sign in with your Supabase staff credentials.'
              : 'Configure VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to enable live Supabase Auth.'}
          </p>

          {profile ? (
            <div className="mt-5 space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
              <p className="font-bold text-brand-forest">
                Signed in as {profile.fullName} ({profile.roleCode ?? 'staff'})
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => navigate(routeForRole(profile.roleCode, profile.isSuperAdmin))}
                >
                  Open Workspace
                </Button>
                <Button size="sm" variant="outline" onClick={() => void signOut()}>
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-3 text-sm">
              {errorMsg ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {errorMsg}
                </div>
              ) : null}
              <div>
                <label className="block text-xs font-semibold text-brand-ink">Work Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="manager@restaurant.com"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brand-ink">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm"
                />
              </div>
              <Button type="submit" variant="primary" fullWidth loading={submitting}>
                <Lock className="h-4 w-4" />
                {isSupabaseConfigured ? 'Sign In with Supabase Auth' : 'Supabase Not Configured'}
              </Button>
            </form>
          )}

          {isDemoPreviewMode ? (
            <div className="mt-6 border-t border-stone-200 pt-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-brand-forest">
                <KeyRound className="h-3.5 w-3.5 text-brand-amber" />
                UI Preview Shortcuts (Demo Mode Only)
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" onClick={() => navigate('/manager')}>
                  Manager View
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate('/kitchen')}>
                  Chef KDS View
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate('/waiter')}>
                  Waiter PWA
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate('/admin')}>
                  Admin View
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
