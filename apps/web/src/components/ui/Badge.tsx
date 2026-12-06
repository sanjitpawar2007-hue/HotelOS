import React from 'react';
import type { DietaryType } from '@smartserve/shared';

type BadgeTone = 'forest' | 'emerald' | 'amber' | 'neutral' | 'rose' | 'blue' | 'dark';

const TONE_MAP: Record<BadgeTone, string> = {
  forest: 'bg-brand-forest text-white border-brand-forest',
  emerald: 'bg-emerald-50 text-brand-emerald border-emerald-200',
  amber: 'bg-amber-50 text-amber-900 border-amber-300',
  neutral: 'bg-stone-100 text-stone-700 border-stone-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  blue: 'bg-sky-50 text-sky-800 border-sky-200',
  dark: 'bg-white/10 text-stone-100 border-white/15',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${TONE_MAP[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function DemoDataBadge({ label = 'DEMO DATA' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-amber/60 bg-brand-amber/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-950">
      <span className="h-1.5 w-1.5 rounded-full bg-brand-amber" />
      {label}
    </span>
  );
}

export function DietaryBadge({ type }: { type: DietaryType }) {
  const isVeg = type === 'veg' || type === 'vegan';
  const color = isVeg ? 'border-emerald-700 text-emerald-700' : 'border-rose-700 text-rose-700';
  const dot = isVeg ? 'bg-emerald-700' : 'bg-rose-700';
  const label =
    type === 'veg' ? 'Veg' : type === 'vegan' ? 'Vegan' : type === 'egg' ? 'Egg' : 'Non-Veg';

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-muted" title={label}>
      <span className={`flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${color}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      </span>
      <span>{label}</span>
    </span>
  );
}

const STATUS_TONE: Record<string, BadgeTone> = {
  available: 'emerald',
  occupied: 'forest',
  reserved: 'amber',
  cleaning: 'blue',
  inactive: 'neutral',
  received: 'amber',
  accepted: 'blue',
  preparing: 'amber',
  partially_ready: 'amber',
  ready: 'emerald',
  served: 'forest',
  completed: 'emerald',
  cancelled: 'rose',
  pending: 'amber',
  held: 'neutral',
  released: 'blue',
  new: 'amber',
  in_progress: 'blue',
  open: 'neutral',
  pending_payment: 'amber',
  partially_paid: 'blue',
  paid: 'emerald',
  verified: 'emerald',
  active: 'emerald',
  suspended: 'rose',
  onboarding: 'amber',
};

export function StatusBadge({ status, dark = false }: { status: string; dark?: boolean }) {
  const label = status.replace(/_/g, ' ');
  const tone = dark && status === 'held' ? 'dark' : STATUS_TONE[status] ?? 'neutral';
  return <Badge tone={tone} className="capitalize">{label}</Badge>;
}
