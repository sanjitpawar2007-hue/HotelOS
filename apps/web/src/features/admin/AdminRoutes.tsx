import React, { useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Building2,
  Cpu,
  Plus,
  QrCode,
  Settings,
  UserPlus,
  Users,
} from 'lucide-react';
import { ROLE_CODES, type RoleCode } from '@hotelos/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import {
  DashboardSidebarShell,
  type SidebarNavItem,
} from '../../components/layout/DashboardSidebarShell';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { QrCodeCard } from '../../components/domain/QrCodeCard';

function AdminSettingsPage({ selectedRestaurant }: { selectedRestaurant: ReturnType<typeof useDemoPreview>['activeRestaurant'] }) {
  const { updateRestaurantSettingsPreview } = useDemoPreview();
  const [name, setName] = useState(selectedRestaurant.name);
  const [welcome, setWelcome] = useState(selectedRestaurant.welcomeMessage);
  const [taxRate, setTaxRate] = useState(String(selectedRestaurant.taxRatePercent));
  const [serviceCharge, setServiceCharge] = useState(
    String(selectedRestaurant.serviceChargePercent),
  );
  const [gstNumber, setGstNumber] = useState(selectedRestaurant.gstNumber ?? '');
  const [logoUrl, setLogoUrl] = useState(selectedRestaurant.logoUrl ?? '');
  const [receiptHeader, setReceiptHeader] = useState(
    selectedRestaurant.receiptHeader ?? 'Printable Guest Receipt',
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateRestaurantSettingsPreview({
      name: name.trim(),
      welcomeMessage: welcome.trim(),
      receiptHeader: receiptHeader.trim() || 'Printable Guest Receipt',
      taxRatePercent: Number(taxRate) || 0,
      serviceChargePercent: Number(serviceCharge) || 0,
      gstNumber: gstNumber.trim() || null,
      logoUrl: logoUrl.trim() || null,
    });
  };

  return (
    <Card className="max-w-2xl">
              <CardHeader
          title="Hotel Profile & Tax Configuration"
          subtitle="Tenant-isolated branding, dining welcome copy, and tax rates"
          className="mb-4"
        />
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-stone-200 bg-brand-ivory/40 p-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-forest/10 text-brand-forest">
            {logoUrl ? (
              <img src={logoUrl} alt="Hotel Logo" className="h-10 w-10 rounded object-cover" />
            ) : (
              <Settings className="h-6 w-6" />
            )}
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold text-brand-ink">Logo Preview</p>
            <p className="text-[11px] text-brand-muted">Enter a logo URL below to see it on receipts</p>
          </div>
        </div>
      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-brand-ink">Hotel Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-brand-ink">Customer Welcome Message</label>
          <textarea
            rows={2}
            value={welcome}
            onChange={(e) => setWelcome(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-brand-ink">Tax Rate (%)</label>
            <input
              type="number"
              step="0.5"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-ink">Service Charge (%)</label>
            <input
              type="number"
              step="0.5"
              value={serviceCharge}
              onChange={(e) => setServiceCharge(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-ink">GSTIN</label>
            <input
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-ink">Logo URL</label>
            <input
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-brand-ink">Receipt Header Text</label>
          <input
            value={receiptHeader}
            onChange={(e) => setReceiptHeader(e.target.value)}
            placeholder="Printable Guest Receipt"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          />
        </div>
        <Button type="submit" variant="primary">
          Save Settings (UI Preview)
        </Button>
      </form>
    </Card>
  );
}

function AdminQrStudioPage() {
  const { tables, activeRestaurant, rotateTableQrPreview, addTablePreview } = useDemoPreview();
  const [modalOpen, setModalOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState('13');
  const [zone, setZone] = useState('Garden Patio');
  const [capacity, setCapacity] = useState('4');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addTablePreview({
      tableNumber: tableNumber.trim(),
      label: `Table ${tableNumber.trim()}`,
      zone: zone.trim(),
      capacity: Number(capacity) || 4,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-brand-ink">
            Table QR Code Studio
          </h2>
          <p className="text-xs text-brand-muted">
            Every table receives a unique signed QR token. Rotating invalidates previous physical prints.
          </p>
        </div>
        <Button variant="accent" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Table
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tables.map((table) => (
          <QrCodeCard
            key={table.id}
            table={table}
            hotelName={activeRestaurant.name}
            hotelSlug={activeRestaurant.slug}
            onRotate={rotateTableQrPreview}
          />
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Dining Table (UI Preview)">
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div>
            <label className="font-semibold">Table Number</label>
            <input
              required
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold">Zone</label>
            <input
              required
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold">Seat Capacity</label>
            <input
              type="number"
              min={1}
              max={24}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <Button type="submit" variant="accent" fullWidth>
            Generate Table & QR
          </Button>
        </form>
      </Modal>
    </div>
  );
}

function AdminStaffPage() {
  const { staff, inviteStaffPreview } = useDemoPreview();
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleCode, setRoleCode] = useState<RoleCode>('waiter');
  const [roleFilter, setRoleFilter] = useState<RoleCode | 'all'>('all');

  const ROLE_PERMISSIONS: Record<RoleCode, string> = {
    hotel_admin: 'Full access: settings, staff, menu, billing, analytics',
    restaurant_admin: 'Full access: settings, staff, menu, billing, analytics',
    manager: 'Menu, orders, staff, analytics (no settings)',
    waiter: 'Order management, table service, customer requests',
    chef: 'Kitchen display, order preparation, course management',
    super_admin: 'Platform-wide access (not assignable)',
  };

  const filteredStaff =
    roleFilter === 'all' ? staff : staff.filter((m) => m.roleCode === roleFilter);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    inviteStaffPreview({ fullName: fullName.trim(), email: email.trim(), phone, roleCode });
    setFullName('');
    setEmail('');
    setPhone('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-brand-ink">
            Staff Accounts & Role-Based Permissions
          </h2>
          <p className="text-xs text-brand-muted">
            Hotel Admins manage staff scoped strictly to their own hotel tenant.
          </p>
        </div>
        <Button variant="accent" onClick={() => setModalOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Invite Staff Member
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-brand-ink">Filter by role:</span>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as RoleCode | 'all')}
          className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs"
        >
          <option value="all">All Roles</option>
          {ROLE_CODES.filter((r) => r !== 'super_admin').map((role) => (
            <option key={role} value={role}>
              {role.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-brand-ivory/70 text-[11px] uppercase tracking-wider text-brand-muted">
              <tr>
                <th className="px-4 py-3">Staff Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Permissions</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Presence</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredStaff.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-brand-ink">{m.fullName}</p>
                    <p className="text-brand-muted">{m.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="forest" className="capitalize">
                      {m.roleCode.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-brand-muted">
                    {ROLE_PERMISSIONS[m.roleCode]}
                  </td>
                  <td className="px-4 py-3 font-mono">{m.staffCode}</td>
                  <td className="px-4 py-3">
                    <Badge tone={m.isOnline ? 'emerald' : 'neutral'}>
                      {m.isOnline ? 'Online' : 'Offline'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={m.isActive ? 'emerald' : 'amber'}>
                      {m.isActive ? 'Active' : 'Suspended'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Invite Staff Member (UI Preview)">
        <form onSubmit={handleInvite} className="space-y-3 text-xs">
          <div>
            <label className="font-semibold">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold">Work Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold">Role</label>
            <select
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value as RoleCode)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 capitalize"
            >
              {ROLE_CODES.filter((r) => r !== 'super_admin').map((role) => (
                <option key={role} value={role}>
                  {role.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="accent" fullWidth>
            Add Staff Preview
          </Button>
        </form>
      </Modal>
    </div>
  );
}

function AdminDevicesAndAuditPage() {
  const { devices, auditLogs } = useDemoPreview();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Physical Wireless Table Button Registry"
          subtitle="Hardware integration architecture — real physical devices pair via authenticated webhook API in Phase 5"
          className="mb-4"
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {devices.map((d) => (
            <div key={d.id} className="rounded-xl border border-stone-200 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-brand-forest">{d.deviceUid}</span>
                <StatusBadge status={d.isActive ? 'active' : 'inactive'} />
              </div>
              <p className="mt-1 text-brand-muted">
                Paired to <strong>Table {d.tableNumber}</strong> · Firmware {d.firmwareVersion}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Object.entries(d.buttonMapping).map(([btn, reqType]) => (
                  <Badge key={btn} tone="neutral">
                    {btn}: {reqType}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Security & Operations Audit Logs"
          subtitle="Immutable event log of billing discounts, QR rotations, order actions & simulations"
          className="mb-4"
        />
        <div className="space-y-2">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-100 bg-brand-ivory/40 px-3.5 py-2.5 text-xs"
            >
              <div>
                <span className="font-mono font-bold text-brand-forest">{log.action}</span>
                <span className="ml-2 text-brand-muted">
                  by {log.actorName} ({log.actorRole})
                </span>
              </div>
              <span className="text-[11px] text-brand-muted">
                {new Date(log.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AdminRoutes() {
  const { restaurants, activeRestaurant } = useDemoPreview();
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(activeRestaurant.id);

  const navItems: SidebarNavItem[] = useMemo(
    () => [
      { to: '/admin', label: 'Hotel Settings', icon: <Settings className="h-4 w-4" />, end: true },
      { to: '/admin/qr', label: 'QR Code Studio', icon: <QrCode className="h-4 w-4" /> },
      { to: '/admin/staff', label: 'Staff & Roles', icon: <Users className="h-4 w-4" /> },
      { to: '/admin/devices', label: 'Hardware & Audit', icon: <Cpu className="h-4 w-4" /> },
    ],
    [],
  );

  const selectedRestaurant = restaurants.find((r) => r.id === selectedRestaurantId) || activeRestaurant;

  return (
    <DashboardSidebarShell
      portalTitle={selectedRestaurant.name}
      portalSubtitle="Hotel Admin Portal"
      navItems={navItems}
      userLabel="Vikramaditya Rao"
      userRoleLabel="Hotel Admin"
      headerActions={
        <div className="flex items-center gap-3">
          <Badge tone="forest">
            <Building2 className="h-3 w-3" />
            Tenant Scoped
          </Badge>
          <select
            value={selectedRestaurantId}
            onChange={(e) => setSelectedRestaurantId(e.target.value)}
            className="rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-medium min-w-[150px]"
            style={{ width: '200px' }}
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      }
    >
      <Routes>
        <Route
          index
          element={<AdminSettingsPage key={selectedRestaurant.id} selectedRestaurant={selectedRestaurant} />}
        />
        <Route path="qr" element={<AdminQrStudioPage />} />
        <Route path="staff" element={<AdminStaffPage />} />
        <Route path="devices" element={<AdminDevicesAndAuditPage />} />
      </Routes>
    </DashboardSidebarShell>
  );
}
