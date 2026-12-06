import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Volume2, VolumeX } from 'lucide-react';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { playKitchenChime } from '../../lib/audioAlert';
import { DemoBanner } from './DemoBanner';

export function KdsShell({
  activeCount,
  heldCoursesCount,
  children,
}: {
  activeCount: number;
  heldCoursesCount: number;
  children: React.ReactNode;
}) {
  const { activeRestaurant, kdsSoundEnabled, setKdsSoundEnabled } = useDemoPreview();
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen bg-brand-charcoal text-stone-100">
      <DemoBanner dark />
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#1F2220] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-amber text-brand-forest">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-base font-extrabold text-white">
                  Kitchen Display System
                </p>
                <p className="text-xs text-stone-400">{activeRestaurant.name}</p>
              </div>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs">
              <span className="text-stone-400">Active Tickets: </span>
              <span className="font-numeric font-bold text-brand-amber">{activeCount}</span>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs">
              <span className="text-stone-400">Held Courses: </span>
              <span className="font-numeric font-bold text-white">{heldCoursesCount}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !kdsSoundEnabled;
                setKdsSoundEnabled(next);
                if (next) playKitchenChime('order');
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                kdsSoundEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-white/5 text-stone-400'
              }`}
            >
              {kdsSoundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {kdsSoundEnabled ? 'Alerts On' : 'Muted'}
            </button>
            <div className="rounded-xl bg-black/30 px-3 py-1.5 font-numeric text-sm font-bold text-brand-amber">
              {clock}
            </div>
          </div>
        </div>
      </header>
      <main className="p-4 sm:p-6">{children}</main>
    </div>
  );
}
