import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { BrandLogo } from '../../components/ui/EmptyState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DemoDataBadge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export function StaffLoginPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    pushToast({
      tone: 'warning',
      title: 'Supabase Auth connects in Phase 3',
      description:
        'Live JWT login is not yet connected. Use the Role Preview buttons below to explore the Phase 2 interfaces.',
    });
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
            <DemoDataBadge label="AUTH PREVIEW" />
          </div>

          <h1 className="mt-5 font-display text-xl font-extrabold text-brand-ink">
            Hospitality Staff Sign-In
          </h1>
          <p className="mt-1 text-xs text-brand-muted">
            {isSupabaseConfigured
              ? 'Supabase URL detected — live Auth endpoint wiring runs in Phase 3.'
              : 'Configure Supabase Auth in Phase 3 for production multi-tenant role sign-in.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-brand-ink">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="manager@hotel.com"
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
            <Button type="submit" variant="primary" fullWidth>
              <Lock className="h-4 w-4" />
              Sign In with Supabase Auth (Phase 3)
            </Button>
          </form>

          <div className="mt-6 border-t border-stone-200 pt-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-brand-forest">
              <KeyRound className="h-3.5 w-3.5 text-brand-amber" />
              Quick Phase 2 UI Preview Access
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
              <Button size="sm" variant="outline" onClick={() => navigate('/admin')}>
                Hotel Admin View
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
