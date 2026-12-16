import type { ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'teal' | 'coral' | 'green' | 'red' | 'amber';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  teal: 'bg-brand-50 text-brand-800 border-brand-200',
  coral: 'bg-coral-50 text-coral-700 border-coral-100',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  red: 'bg-rose-50 text-rose-700 border-rose-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200'
};

export function Badge({
  variant = 'neutral',
  className = '',
  children
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
