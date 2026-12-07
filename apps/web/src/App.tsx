import React, { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider } from './state/AuthContext';
import { DemoPreviewProvider } from './state/DemoPreviewContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Skeleton } from './components/ui/EmptyState';

const PortalHubPage = React.lazy(() =>
  import('./features/landing/PortalHubPage').then((m) => ({ default: m.PortalHubPage })),
);
const StaffLoginPage = React.lazy(() =>
  import('./features/auth/StaffLoginPage').then((m) => ({ default: m.StaffLoginPage })),
);
const QrScanResolverPage = React.lazy(() =>
  import('./features/customer/CustomerRoutes').then((m) => ({ default: m.QrScanResolverPage })),
);
const CustomerRoutes = React.lazy(() =>
  import('./features/customer/CustomerRoutes').then((m) => ({ default: m.CustomerRoutes })),
);
const ManagerRoutes = React.lazy(() =>
  import('./features/manager/ManagerRoutes').then((m) => ({ default: m.ManagerRoutes })),
);
const KitchenDisplayPage = React.lazy(() =>
  import('./features/kitchen/KitchenDisplayPage').then((m) => ({ default: m.KitchenDisplayPage })),
);
const WaiterDashboardPage = React.lazy(() =>
  import('./features/waiter/WaiterDashboardPage').then((m) => ({
    default: m.WaiterDashboardPage,
  })),
);
const AdminRoutes = React.lazy(() =>
  import('./features/admin/AdminRoutes').then((m) => ({ default: m.AdminRoutes })),
);
const SuperAdminRoutes = React.lazy(() =>
  import('./features/super-admin/SuperAdminRoutes').then((m) => ({
    default: m.SuperAdminRoutes,
  })),
);
const CheckoutPage = React.lazy(() =>
  import('./features/checkout/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const CustomerPortalPage = React.lazy(() =>
  import('./features/customer/CustomerPortalPage').then((m) => ({ default: m.CustomerPortalPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-6">
      <Skeleton className="h-12 w-56" />
      <Skeleton className="h-44 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-36 w-full" />
      </div>
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <DemoPreviewProvider>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/" element={<PortalHubPage />} />
              <Route path="/login" element={<StaffLoginPage />} />
              <Route path="/scan/:qrToken" element={<QrScanResolverPage />} />
              <Route path="/dine/*" element={<CustomerRoutes />} />
              <Route
                path="/manager/*"
                element={
                  <ProtectedRoute allowedRoles={['manager', 'restaurant_admin', 'hotel_admin']}>
                    <ManagerRoutes />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/kitchen"
                element={
                  <ProtectedRoute allowedRoles={['chef', 'manager', 'restaurant_admin', 'hotel_admin']}>
                    <KitchenDisplayPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/waiter"
                element={
                  <ProtectedRoute allowedRoles={['waiter', 'manager', 'restaurant_admin', 'hotel_admin']}>
                    <WaiterDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute allowedRoles={['restaurant_admin', 'hotel_admin']}>
                    <AdminRoutes />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/super-admin/*"
                element={
                  <ProtectedRoute allowedRoles={['super_admin']}>
                    <SuperAdminRoutes />
                  </ProtectedRoute>
                }
              />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/customer-portal" element={<CustomerPortalPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </DemoPreviewProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
