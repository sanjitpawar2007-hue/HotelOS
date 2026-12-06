import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  surface?: 'light' | 'dark' | 'ivory';
  padded?: boolean;
}

export function Card({
  surface = 'light',
  padded = true,
  className = '',
  children,
  ...props
}: CardProps) {
  const surfaceStyles =
    surface === 'dark'
      ? 'bg-[#313533] text-white border border-white/10 shadow-card'
      : surface === 'ivory'
        ? 'bg-brand-ivory text-brand-ink border border-brand-forest/10'
        : 'bg-white text-brand-ink border border-brand-forest/10 shadow-card';

  return (
    <div
      className={`rounded-2xl ${surfaceStyles} ${padded ? 'p-5' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between gap-3 ${className}`}>
      <div>
        <h3 className="font-display text-base font-bold leading-snug">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-brand-muted">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
