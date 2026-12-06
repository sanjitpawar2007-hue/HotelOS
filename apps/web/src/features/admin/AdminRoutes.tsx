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
import { ROLE_CODES, type RoleCode } from '@smartserve/shared';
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

function AdminSettingsPage() {
  const { activeRestaurant, updateRestaurantSettingsPreview } = useDemoPreview();
  const [name, setName] = useState(activeRestaurant.name);
  const [welcome, setWelcome] = useState(activeRestaurant.welcomeMessage);
  const [taxRate, setTaxRate] = useState(String(activeRestaurant.taxRatePercent));
  const [serviceCharge, setServiceCharge] = useState(
    String(activeRestaurant.serviceChargePercent),
  );
  const [gstNumber, setGstNumber] = useState(activeRestaurant.gstNumber ?? '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateRestaurantSettingsPreview({
      name: name.trim(),
      welcomeMessage: welcome.trim(),
      taxRatePercent: Number(taxRate) || 0,
      serviceChargePercent: Number(serviceCharge) || 0,
      gstNumber: gstNumber.trim() || null,
    });
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader
        title="Restaurant Profile & Tax Configuration"
        subtitle="Tenant-isolated branding, dining welcome copy, and tax rates"
        className="mb-4"
      />
      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-brand-ink">Restaurant Name</label>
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
            restaurantName={activeRestaurant.name}
            restaurantSlug={activeRestaurant.slug}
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
            Restaurant Admins manage staff scoped strictly to their own restaurant tenant.
          </p>
        </div>
        <Button variant="accent" onClick={() => setModalOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Invite Staff Member
        </Button>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-brand-ivory/70 text-[11px] uppercase tracking-wider text-brand-muted">
              <tr>
                <th className="px-4 py-3">Staff Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Presence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {staff.map((m) => (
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
                  <td className="px-4 py-3 font-mono">{m.staffCode}</td>
                  <td className="px-4 py-3">
                    <Badge tone={m.isOnline ? 'emerald' : 'neutral'}>
                      {m.isOnline ? 'Online' : 'Offline'}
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
  const { activeRestaurant } = useDemoPreview();
  const navItems: SidebarNavItem[] = useMemo(
    () => [
      { to: '/admin', label: 'Restaurant Settings', icon: <Settings className="h-4 w-4" />, end: true },
      { to: '/admin/qr', label: 'QR Code Studio', icon: <QrCode className="h-4 w-4" /> },
      { to: '/admin/staff', label: 'Staff & Roles', icon: <Users className="h-4 w-4" /> },
      { to: '/admin/devices', label: 'Hardware & Audit', icon: <Cpu className="h-4 w-4" /> },
    ],
    [],
  );

  return (
    <DashboardSidebarShell
      portalTitle={activeRestaurant.name}
      portalSubtitle="Restaurant Admin Portal"
      navItems={navItems}
      userLabel="Vikramaditya Rao"
      userRoleLabel="Restaurant Admin · ADM-01"
      headerActions={
        <Badge tone="forest">
          <Building2 className="h-3 w-3" />
          Tenant Scoped
        </Badge>
      }
    >
      <Routes>
        <Route index element={<AdminSettingsPage />} />
        <Route path="qr" element={<AdminQrStudioPage />} />
        <Route path="staff" element={<AdminStaffPage />} />
        <Route path="devices" element={<AdminDevicesAndAuditPage />} />
      </Routes>
    </DashboardSidebarShell>
  );
}
