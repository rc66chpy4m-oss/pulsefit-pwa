import React from 'react';
import { BarChart3, CalendarDays, Cloud, CloudOff, Flame, RefreshCw, Settings } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '../lib/cx';
import { isDriveSupported } from '../services/googleDrive';
import { SyncStatus } from '../types';

export type TabId = 'today' | 'programs' | 'stats' | 'settings';

const TABS: ReadonlyArray<{ id: TabId; label: string; icon: LucideIcon }> = [
  { id: 'today', label: "Aujourd'hui", icon: Flame },
  { id: 'programs', label: 'Programmes', icon: CalendarDays },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'settings', label: 'Réglages', icon: Settings },
];

interface NavProps {
  active: TabId;
  onSelect: (tab: TabId) => void;
  syncStatus: SyncStatus;
}

const SYNC_VIEW: Record<SyncStatus, { label: string; icon: LucideIcon; className: string }> = {
  synced: { label: 'Synchronisé', icon: Cloud, className: 'text-ok-ink' },
  syncing: { label: 'Synchro…', icon: RefreshCw, className: 'text-ink-2' },
  offline: { label: 'Hors-ligne', icon: CloudOff, className: 'text-ink-2' },
  pending: { label: 'En attente', icon: Cloud, className: 'text-warn-ink' },
  error: { label: 'Erreur de synchro', icon: Cloud, className: 'text-danger-ink' },
};

const SyncButton: React.FC<{ status: SyncStatus; onClick: () => void; className?: string }> = ({
  status,
  onClick,
  className,
}) => {
  if (!isDriveSupported()) return null;
  const view = SYNC_VIEW[status];
  const Icon = view.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'press hit-44 flex items-center gap-1.5 rounded-full bg-raised px-3 py-1.5 text-sub font-medium',
        view.className,
        className
      )}
    >
      <Icon aria-hidden className={cx('h-4 w-4', status === 'syncing' && 'motion-safe:animate-spin')} />
      {view.label}
    </button>
  );
};

const Brand: React.FC = () => (
  <div className="flex items-center gap-2.5">
    <img src="./icons/icon.svg" alt="" width={28} height={28} className="h-7 w-7 rounded-[8px]" />
    <span className="text-title3 font-bold text-ink">PulseFit</span>
  </div>
);

/** Phones and tablets: translucent header and bottom tab bar. */
export const TopBar: React.FC<NavProps> = ({ onSelect, syncStatus }) => (
  <div className="bar-glass hairline-b safe-top sticky top-0 z-20 px-4 pb-2.5 lg:hidden">
    <div className="mx-auto flex max-w-3xl items-center justify-between">
      <Brand />
      <SyncButton status={syncStatus} onClick={() => onSelect('settings')} />
    </div>
  </div>
);

export const TabBar: React.FC<NavProps> = ({ active, onSelect }) => (
  <nav
    aria-label="Navigation principale"
    className="bar-glass hairline-t fixed inset-x-0 bottom-0 z-30 lg:hidden"
    style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 6px)' }}
  >
    <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
      {TABS.map(({ id, label, icon: Icon }) => {
        const selected = active === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={selected ? 'page' : undefined}
            onClick={() => onSelect(id)}
            className={cx(
              'press flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-ctl',
              selected ? 'text-accent-ink' : 'text-ink-3'
            )}
          >
            <Icon aria-hidden className="h-[23px] w-[23px]" strokeWidth={selected ? 2.3 : 1.9} />
            <span className="text-cap font-medium">{label}</span>
          </button>
        );
      })}
    </div>
  </nav>
);

/** Desktop: side navigation with one highlight that glides between items. */
export const SideNav: React.FC<NavProps> = ({ active, onSelect, syncStatus }) => {
  const index = TABS.findIndex((tab) => tab.id === active);
  return (
    <aside className="hairline sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between border-y-0 border-l-0 px-4 py-6 lg:flex">
      <div>
        <div className="mb-7 px-3">
          <Brand />
        </div>
        <nav aria-label="Navigation principale" className="relative">
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-11 rounded-ctl bg-raised transition-transform duration-std ease-glide"
            style={{ transform: `translateY(${index * 48}px)` }}
          />
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={active === id ? 'page' : undefined}
              onClick={() => onSelect(id)}
              className={cx(
                'relative mb-1 flex h-11 w-full items-center gap-3 rounded-ctl px-3 text-left text-body font-medium transition-colors duration-micro',
                active === id ? 'text-ink' : 'text-ink-2 hover:text-ink'
              )}
            >
              <Icon aria-hidden className={cx('h-5 w-5', active === id && 'text-accent-ink')} />
              {label}
            </button>
          ))}
        </nav>
      </div>
      <SyncButton status={syncStatus} onClick={() => onSelect('settings')} className="self-start" />
    </aside>
  );
};
