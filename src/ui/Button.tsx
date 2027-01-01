import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '../lib/cx';

type Variant = 'primary' | 'tinted' | 'neutral' | 'plain' | 'danger' | 'ok';
type Size = 'lg' | 'md' | 'sm';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  trailingIcon?: LucideIcon;
  block?: boolean;
  /** Solid icon shape, e.g. Play */
  fillIcon?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-on',
  tinted: 'bg-accent/15 text-accent-ink hover:bg-accent/20',
  neutral: 'bg-raised text-ink hover:bg-track',
  plain: 'text-accent-ink hover:bg-accent/10',
  danger: 'bg-danger/15 text-danger-ink hover:bg-danger/20',
  ok: 'bg-ok text-ok-on',
};

const SIZES: Record<Size, string> = {
  lg: 'min-h-[54px] px-5 text-title3',
  md: 'min-h-[48px] px-4 text-body font-semibold',
  sm: 'min-h-[44px] px-3.5 text-sub font-semibold',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant = 'neutral', size = 'md', icon: Icon, trailingIcon: Trailing, block, fillIcon, className, children, type = 'button', ...rest },
    ref
  ) => (
    <button
      ref={ref}
      type={type}
      className={cx(
        'press inline-flex items-center justify-center gap-2 rounded-ctl text-center disabled:opacity-50',
        SIZES[size],
        VARIANTS[variant],
        block && 'w-full',
        className
      )}
      {...rest}
    >
      {Icon && <Icon aria-hidden className={cx('h-[18px] w-[18px] shrink-0', fillIcon && 'fill-current')} />}
      {children}
      {Trailing && <Trailing aria-hidden className="h-[18px] w-[18px] shrink-0" />}
    </button>
  )
);
Button.displayName = 'Button';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  tone?: 'neutral' | 'accent' | 'danger';
  bare?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({ icon: Icon, label, tone = 'neutral', bare, className, ...rest }) => (
  <button
    type="button"
    aria-label={label}
    className={cx(
      'press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-40',
      !bare && 'bg-raised hover:bg-track',
      tone === 'accent' ? 'text-accent-ink' : tone === 'danger' ? 'text-danger-ink' : 'text-ink-2',
      className
    )}
    {...rest}
  >
    <Icon aria-hidden className="h-5 w-5" />
  </button>
);
