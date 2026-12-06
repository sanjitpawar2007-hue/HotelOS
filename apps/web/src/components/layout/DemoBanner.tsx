import { Link } from 'react-router-dom';
import { ArrowLeftRight, Database } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabaseClient';

export function DemoBanner({ dark = false }: { dark?: boolean }) {
  return (
    <div
      className={`no-print flex flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 text-xs ${
        dark
          ? 'border-white/10 bg-[#1D201E] text-stone-200'
          : 'border-brand-amber/35 bg-amber-50/90 text-amber-950'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-amber px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-brand-forest">
          <Database className="h-3 w-3" />
          Demo Data · Phase 2 UI Preview
        </span>
        <span className={dark ? 'text-stone-300' : 'text-amber-900'}>
          {isSupabaseConfigured
            ? 'Supabase env detected — live API routes connect in Phase 3.'
            : 'Running with interactive sample data — live database persistence connects in Phase 3.'}
        </span>
      </div>
      <Link
        to="/"
        className={`inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline ${
          dark ? 'text-brand-amber' : 'text-brand-forest'
        }`}
      >
        <ArrowLeftRight className="h-3.5 w-3.5" />
        Switch Role / Portal
      </Link>
    </div>
  );
}
