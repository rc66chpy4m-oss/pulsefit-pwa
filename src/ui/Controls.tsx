import React, { useId, useRef, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '../lib/cx';

/* ---------- Segmented control: one indicator glides between options ---------- */

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string; icon?: LucideIcon }>;
  /** "tabs" switches views, "radio" picks a setting */
  kind?: 'tabs' | 'radio';
  size?: 'md' | 'sm';
  className?: string;
}

export function Segmented<T extends string | number>({
  label,
  value,
  onChange,
  options,
  kind = 'radio',
  size = 'md',
  className,
}: SegmentedProps<T>): React.ReactElement {
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role={kind === 'tabs' ? 'tablist' : 'radiogroup'}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx('relative grid rounded-ctl bg-raised p-1', className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-chip bg-thumb shadow-card transition-transform duration-std ease-glide"
        style={{
          width: `calc((100% - 8px) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((option, i) => {
        const active = i === index;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[i] = node;
            }}
            type="button"
            role={kind === 'tabs' ? 'tab' : 'radio'}
            aria-selected={kind === 'tabs' ? active : undefined}
            aria-checked={kind === 'radio' ? active : undefined}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cx(
              'relative z-10 flex items-center justify-center gap-1.5 rounded-chip px-1.5 text-sub font-semibold transition-colors duration-micro',
              size === 'md' ? 'min-h-[44px]' : 'hit-44 min-h-[36px]',
              active ? 'text-ink' : 'text-ink-2 hover:text-ink'
            )}
          >
            {Icon && <Icon aria-hidden className="h-4 w-4 shrink-0" />}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Filter chip ---------- */

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
  tone?: 'accent' | 'ok' | 'warn' | 'danger';
  icon?: LucideIcon;
}

const CHIP_TONES = {
  accent: 'border-accent/50 bg-accent/15 text-accent-ink',
  ok: 'border-ok/50 bg-ok/15 text-ok-ink',
  warn: 'border-warn/50 bg-warn/15 text-warn-ink',
  danger: 'border-danger/50 bg-danger/15 text-danger-ink',
};

export const Chip: React.FC<ChipProps> = ({ selected, tone = 'accent', icon: Icon, className, children, ...rest }) => (
  <button
    type="button"
    aria-pressed={selected}
    className={cx(
      'press hit-44 inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sub font-medium',
      selected ? CHIP_TONES[tone] : 'border-line/10 bg-surface text-ink-2 hover:text-ink',
      className
    )}
    {...rest}
  >
    {Icon && <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />}
    {children}
  </button>
);

/* ---------- Choice tile / row, used in onboarding ---------- */

interface ChoiceProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
  tone?: 'accent' | 'ok' | 'warn' | 'danger';
  /** Full-width row with a check mark instead of a centered tile */
  row?: boolean;
}

export const Choice: React.FC<ChoiceProps> = ({ selected, tone = 'accent', row, className, children, ...rest }) => (
  <button
    type="button"
    aria-pressed={selected}
    className={cx(
      'press press-soft min-h-[48px] rounded-ctl border text-sub font-medium',
      row ? 'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left' : 'px-1.5 text-center',
      selected ? CHIP_TONES[tone] : 'border-line/10 bg-surface text-ink-2 hover:text-ink',
      className
    )}
    {...rest}
  >
    {row ? <span className="min-w-0 flex-1">{children}</span> : children}
    {row && (
      <Check
        aria-hidden
        className={cx(
          'h-[18px] w-[18px] shrink-0 transition duration-std ease-glide',
          selected ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
        )}
      />
    )}
  </button>
);

/* ---------- Switch row ---------- */

export const SwitchRow: React.FC<{
  checked: boolean;
  onChange: () => void;
  label: string;
  hint?: string;
  icon?: LucideIcon;
  className?: string;
}> = ({ checked, onChange, label, hint, icon: Icon, className }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onChange}
    className={cx('flex min-h-[52px] w-full items-center gap-3 py-2 text-left', className)}
  >
    {Icon && <Icon aria-hidden className={cx('h-5 w-5 shrink-0', checked ? 'text-accent-ink' : 'text-ink-3')} />}
    <span className="min-w-0 flex-1">
      <span className="block text-body font-medium text-ink">{label}</span>
      {hint && <span className="block text-sub text-ink-2">{hint}</span>}
    </span>
    <span
      aria-hidden
      className={cx(
        'relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-std',
        checked ? 'bg-ok' : 'bg-track'
      )}
    >
      <span
        className="absolute left-0.5 top-0.5 h-[27px] w-[27px] rounded-full bg-white shadow-card transition-transform duration-std ease-glide"
        style={{ transform: checked ? 'translateX(20px)' : undefined }}
      />
    </span>
  </button>
);

/* ---------- Number field: lets you clear and retype before it commits ---------- */

interface NumberFieldProps {
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max?: number;
  step?: number;
  label?: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
}

export const NumberField: React.FC<NumberFieldProps> = ({
  value,
  onCommit,
  min,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  label,
  ariaLabel,
  className,
  inputClassName,
}) => {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);

  const parse = (raw: string): number | null => {
    if (raw.trim() === '') return null;
    const parsed = Number(raw.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  };

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sub font-medium text-ink-2">
          {label}
        </label>
      )}
      <input
        id={id}
        type="number"
        inputMode={step % 1 === 0 ? 'numeric' : 'decimal'}
        aria-label={label ? undefined : ariaLabel}
        min={min}
        max={Number.isFinite(max) ? max : undefined}
        step={step}
        value={draft ?? String(value)}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          const raw = event.target.value;
          setDraft(raw);
          const parsed = parse(raw);
          if (parsed !== null && parsed >= min && parsed <= max) onCommit(parsed);
        }}
        onBlur={() => {
          const parsed = draft === null ? null : parse(draft);
          if (parsed !== null) onCommit(Math.min(max, Math.max(min, parsed)));
          setDraft(null);
        }}
        className={cx('field tnum px-2 text-center font-semibold', inputClassName)}
      />
    </div>
  );
};

/* ---------- Stepper ---------- */

export const Stepper: React.FC<{
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseLabel: string;
  increaseLabel: string;
  children: React.ReactNode;
}> = ({ onDecrease, onIncrease, decreaseLabel, increaseLabel, children }) => (
  <div className="flex items-center justify-between gap-3">
    <button
      type="button"
      aria-label={decreaseLabel}
      onClick={onDecrease}
      className="press flex h-14 w-14 items-center justify-center rounded-full bg-raised text-ink hover:bg-track"
    >
      <Minus aria-hidden className="h-6 w-6" />
    </button>
    <div className="min-w-0 flex-1 text-center">{children}</div>
    <button
      type="button"
      aria-label={increaseLabel}
      onClick={onIncrease}
      className="press flex h-14 w-14 items-center justify-center rounded-full bg-raised text-ink hover:bg-track"
    >
      <Plus aria-hidden className="h-6 w-6" />
    </button>
  </div>
);
