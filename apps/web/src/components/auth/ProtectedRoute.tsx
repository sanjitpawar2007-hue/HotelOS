import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import type { RoleCode } from '@hotelos/shared';
import { useStaffAuth } from '../../state/AuthContext';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/EmptyState';

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: RoleCode[];
  children: React.ReactNode;
}) {
  const { loading, profile, isDemoPreviewMode } = useStaffAuth();
  const location = useLocation();

  // In explicit demo preview mode (VITE_USE_DEMO_PREVIEW !== 'false'), preview routes remain inspectable
  if (isDemoPreviewMode && !profile) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (!profile) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const hasAccess =
    profile.isSuperAdmin || (profile.roleCode !== null && allowedRoles.includes(profile.roleCode));

  if (!hasAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-ivory p-6">
        <Card className="max-w-md text-center">
          <h2 className="font-display text-lg font-bold text-rose-800">
            Access Restricted for Role
          </h2>
          <p className="mt-2 text-xs text-brand-muted">
            Signed in as <strong>{profile.email}</strong> ({profile.roleCode ?? 'unassigned'}).
            This workspace requires one of: {allowedRoles.join(', ')}.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link
              to="/"
              className="rounded-xl bg-brand-forest px-4 py-2 text-xs font-semibold text-white"
            >
              Portal Hub
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
