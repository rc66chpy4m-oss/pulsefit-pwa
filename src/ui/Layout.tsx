import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '../lib/cx';

export const PageHeader: React.FC<{
  title: string;
  eyebrow?: string;
  trailing?: React.ReactNode;
}> = ({ title, eyebrow, trailing }) => (
  <header className="flex min-h-[48px] items-end justify-between gap-3">
    <div className="min-w-0">
      {eyebrow && <p className="text-sub font-semibold text-ink-2">{eyebrow}</p>}
      <h1 className="text-title1 text-ink lg:text-display">{title}</h1>
    </div>
    {trailing}
  </header>
);

interface CardProps {
  title?: string;
  icon?: LucideIcon;
  /** Small control or value on the title line */
  trailing?: React.ReactNode;
  className?: string;
  flush?: boolean;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ title, icon: Icon, trailing, className, flush, children }) => (
  <section className={cx('hairline rounded-card bg-surface shadow-card', !flush && 'p-4 sm:p-5', className)}>
    {title && (
      <div className={cx('flex min-h-[28px] items-center justify-between gap-3', flush ? 'px-4 pt-4 sm:px-5 sm:pt-5' : 'mb-3')}>
        <h2 className="flex min-w-0 items-center gap-2 text-title3 text-ink">
          {Icon && <Icon aria-hidden className="h-[18px] w-[18px] shrink-0 text-ink-3" />}
          <span className="min-w-0">{title}</span>
        </h2>
        {trailing}
      </div>
    )}
    {children}
  </section>
);

type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger';

const BADGE_TONES: Record<Tone, string> = {
  neutral: 'bg-raised text-ink-2',
  accent: 'bg-accent/15 text-accent-ink',
  ok: 'bg-ok/15 text-ok-ink',
  warn: 'bg-warn/15 text-warn-ink',
  danger: 'bg-danger/15 text-danger-ink',
};

export const Badge: React.FC<{
  tone?: Tone;
  icon?: LucideIcon;
  className?: string;
  children: React.ReactNode;
}> = ({ tone = 'neutral', icon: Icon, className, children }) => (
  <span
    className={cx(
      'tnum inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-cap font-semibold',
      BADGE_TONES[tone],
      className
    )}
  >
    {Icon && <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />}
    {children}
  </span>
);

export const Notice: React.FC<{
  tone?: Tone;
  icon?: LucideIcon;
  className?: string;
  role?: 'status' | 'alert';
  children: React.ReactNode;
}> = ({ tone = 'neutral', icon: Icon, className, role, children }) => (
  <div role={role} className={cx('flex items-start gap-2.5 rounded-ctl px-3.5 py-3 text-sub', BADGE_TONES[tone], className)}>
    {Icon && <Icon aria-hidden className="mt-px h-4 w-4 shrink-0" />}
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);

export const Stat: React.FC<{ value: React.ReactNode; label: string; className?: string }> = ({
  value,
  label,
  className,
}) => (
  <div className={cx('hairline rounded-card bg-surface px-3 py-3.5 shadow-card', className)}>
    <p className="tnum text-title2 text-ink">{value}</p>
    <p className="mt-0.5 text-sub text-ink-2">{label}</p>
  </div>
);

export const EmptyState: React.FC<{
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ icon: Icon, title, children, action }) => (
  <div className="flex flex-col items-center px-4 py-8 text-center">
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-raised text-ink-3">
      <Icon aria-hidden className="h-6 w-6" />
    </span>
    <p className="text-title3 text-ink">{title}</p>
    {children && <p className="mt-1 max-w-[34ch] text-sub text-ink-2">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/** Fills by scaling, never by animating width. */
export const ProgressBar: React.FC<{
  value: number;
  label: string;
  tone?: 'accent' | 'ok';
  className?: string;
}> = ({ value, label, tone = 'accent', className }) => {
  const ratio = Math.max(0, Math.min(1, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      className={cx('h-1.5 w-full overflow-hidden rounded-full bg-track', className)}
    >
      <div
        className={cx(
          'h-full origin-left rounded-full transition-transform duration-sheet ease-glide',
          tone === 'ok' ? 'bg-ok' : 'bg-accent'
        )}
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
};
