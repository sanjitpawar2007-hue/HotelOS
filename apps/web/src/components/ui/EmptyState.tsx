import React from 'react';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-stone-200/80 ${className}`} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  dark = false,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center ${
        dark
          ? 'border-white/15 bg-white/5 text-stone-200'
          : 'border-brand-forest/15 bg-white/70 text-brand-ink'
      }`}
    >
      <div
        className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl ${
          dark ? 'bg-white/10 text-brand-amber' : 'bg-brand-ivory text-brand-forest'
        }`}
      >
        {icon}
      </div>
      <h4 className="font-display text-base font-bold">{title}</h4>
      <p className={`mt-1 max-w-sm text-sm ${dark ? 'text-stone-400' : 'text-brand-muted'}`}>
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function BrandLogo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <img src="/icons/smartserve-mark.svg" alt="SmartServe" className="h-8 w-8 rounded-lg shadow-sm" />
      <div className="leading-none">
        <span
          className={`font-display text-base font-extrabold tracking-tight ${
            dark ? 'text-white' : 'text-brand-forest'
          }`}
        >
          Smart<span className="text-brand-amber">Serve</span>
        </span>
        <span
          className={`block text-[10px] font-medium uppercase tracking-widest ${
            dark ? 'text-stone-300/75' : 'text-brand-muted'
          }`}
        >
          Hospitality OS
        </span>
      </div>
    </div>
  );
}
