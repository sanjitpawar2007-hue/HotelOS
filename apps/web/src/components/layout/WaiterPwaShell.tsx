import React, { useState } from 'react';
import { Bell, BellRing, Radio, Smartphone } from 'lucide-react';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import {
  getBrowserNotificationStatus,
  requestBrowserNotificationPermission,
  type NotificationStatus,
} from '../../lib/pwa';
import { useToast } from '../ui/Toast';
import { DemoBanner } from './DemoBanner';

export function WaiterPwaShell({ children }: { children: React.ReactNode }) {
  const { staff, activeWaiterId, setActiveWaiterId, toggleWaiterOnline } = useDemoPreview();
  const { pushToast } = useToast();
  const waiters = staff.filter((s) => s.roleCode === 'waiter');
  const currentWaiter = waiters.find((w) => w.id === activeWaiterId) ?? waiters[0]!;
  const [notifStatus, setNotifStatus] = useState<NotificationStatus>(() => getBrowserNotificationStatus());

  const handleEnableNotifs = async () => {
    const res = await requestBrowserNotificationPermission();
    setNotifStatus(res);
    pushToast({
      tone: res === 'granted' ? 'info' : 'warning',
      title:
        res === 'granted'
          ? 'Browser notifications enabled'
          : 'Using in-app sound & toast fallback',
      description:
        res === 'granted'
          ? 'Assigned table service requests will trigger desktop/mobile notifications.'
          : 'Permission not granted — Waiter PWA remains synced with in-app alerts.',
    });
  };

  return (
    <div className="min-h-screen bg-brand-ivory text-brand-ink">
      <DemoBanner />
      <header className="sticky top-0 z-30 bg-brand-forest text-white shadow-sm">
        <div className="mx-auto max-w-xl px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-emerald text-brand-amber">
                <Smartphone className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-sm font-bold leading-tight">Waiter Service PWA</p>
                <p className="text-[11px] text-stone-300">
                  {currentWaiter.staffCode} · {currentWaiter.assignedTableIds.length} Assigned Tables
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => toggleWaiterOnline(currentWaiter.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                currentWaiter.isOnline
                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50'
                  : 'bg-white/10 text-stone-300 ring-1 ring-white/20'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              {currentWaiter.isOnline ? 'On Duty' : 'Offline'}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
            <label className="flex items-center gap-2 text-xs text-stone-300">
              <span>Preview as:</span>
              <select
                value={currentWaiter.id}
                onChange={(e) => setActiveWaiterId(e.target.value)}
                className="rounded-lg border border-white/20 bg-brand-emerald px-2.5 py-1 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-brand-amber"
              >
                {waiters.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.fullName} ({w.assignedTableIds.length} tables)
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleEnableNotifs}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-stone-200 hover:bg-white/20"
            >
              {notifStatus === 'granted' ? (
                <>
                  <BellRing className="h-3.5 w-3.5 text-brand-amber" />
                  Push Ready
                </>
              ) : (
                <>
                  <Bell className="h-3.5 w-3.5 text-brand-amber" />
                  Enable Alerts
                </>
              )}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-5">{children}</main>
    </div>
  );
}
