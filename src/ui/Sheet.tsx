import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cx } from '../lib/cx';
import { useLastWhile, usePresence } from '../lib/motion';
import { Button, IconButton } from './Button';

/* Only the top overlay reacts to Escape and traps focus; body scroll unlocks with the last one. */
const stack: HTMLElement[] = [];
let previousOverflow = '';

function pushOverlay(panel: HTMLElement): void {
  if (stack.length === 0) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  stack.push(panel);
}

function removeOverlay(panel: HTMLElement): void {
  const index = stack.indexOf(panel);
  if (index === -1) return;
  stack.splice(index, 1);
  if (stack.length === 0) document.body.style.overflow = previousOverflow;
}

/** After the commit: React puts focus back where it was while it is still committing. */
function returnFocus(opener: HTMLElement | null): void {
  queueMicrotask(() => {
    const top = stack[stack.length - 1];
    if (opener?.isConnected && (!top || top.contains(opener))) opener.focus({ preventScroll: true });
  });
}

const FOCUSABLE =
  'button:not([disabled]):not([tabindex="-1"]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function useOverlay(open: boolean, panelRef: React.RefObject<HTMLElement>, onClose: () => void): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const opener = document.activeElement as HTMLElement | null;
    pushOverlay(panel);
    if (!panel.contains(opener)) panel.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (stack[stack.length - 1] !== panel) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (node) => node.offsetParent !== null
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      removeOverlay(panel);
      returnFocus(opener);
    };
  }, [open, panelRef]);
}

/** Drag the sheet header down to dismiss. Moves the panel directly: no React render per frame. */
function useDragToDismiss(panelRef: React.RefObject<HTMLElement>, onClose: () => void) {
  const drag = useRef<{ startY: number; lastY: number; lastT: number; velocity: number } | null>(null);

  const release = (dismiss: boolean) => {
    const panel = panelRef.current;
    drag.current = null;
    if (!panel) return;
    if (dismiss) {
      onClose();
      return;
    }
    panel.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
    panel.style.transform = '';
  };

  return {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      const interactive = (event.target as HTMLElement).closest('button, input, a');
      if (interactive || event.button !== 0 || window.innerWidth >= 640) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0 };
      if (panelRef.current) panelRef.current.style.transition = 'none';
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      const current = drag.current;
      const panel = panelRef.current;
      if (!current || !panel) return;
      const dt = Math.max(1, event.timeStamp - current.lastT);
      current.velocity = (event.clientY - current.lastY) / dt;
      current.lastY = event.clientY;
      current.lastT = event.timeStamp;
      const offset = event.clientY - current.startY;
      // Resist upward pulls instead of detaching from the bottom edge
      panel.style.transform = `translateY(${offset > 0 ? offset : offset / 8}px)`;
    },
    onPointerUp: () => {
      const current = drag.current;
      if (!current) return;
      const offset = current.lastY - current.startY;
      release(offset > 120 || (offset > 24 && current.velocity > 0.6));
    },
    onPointerCancel: () => {
      if (drag.current) release(false);
    },
  };
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name of the dialog */
  label: string;
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  closeLabel?: string;
  /** Pinned under the scrolling content */
  footer?: React.ReactNode;
  size?: 'md' | 'lg';
  children: React.ReactNode;
}

/** Bottom sheet on phones, centered dialog on larger screens. */
export const Sheet: React.FC<SheetProps> = ({
  open,
  onClose,
  label,
  title,
  eyebrow,
  closeLabel = 'Fermer',
  footer,
  size = 'md',
  children,
}) => {
  const { mounted, state } = usePresence(open, 240);
  const panelRef = useRef<HTMLDivElement>(null);
  const content = useLastWhile(open, { label, title, eyebrow, footer, children });
  useOverlay(open, panelRef, onClose);
  const dragHandlers = useDragToDismiss(panelRef, onClose);

  // A panel reopened before its exit ended must not keep the dragged offset
  useEffect(() => {
    if (open && panelRef.current) panelRef.current.style.transform = '';
  }, [open]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={cx(
        'fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6',
        state === 'closed' && 'pointer-events-none'
      )}
    >
      <div className="scrim absolute inset-0" data-state={state} onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={content.label}
        tabIndex={-1}
        data-state={state}
        className={cx(
          'sheet-panel hairline relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-sheet bg-surface shadow-sheet sm:max-h-[86dvh] sm:rounded-sheet',
          size === 'lg' ? 'sm:max-w-xl lg:max-w-5xl' : 'sm:max-w-lg'
        )}
      >
        <div className="hairline-b shrink-0 touch-none select-none px-4 pb-3 pt-2 sm:touch-auto sm:px-5 sm:pt-4" {...dragHandlers}>
          <div aria-hidden className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-track sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {content.eyebrow && <p className="text-sub font-medium text-ink-2">{content.eyebrow}</p>}
              <h2 className="text-title2 text-ink">{content.title}</h2>
            </div>
            <IconButton icon={X} label={closeLabel} onClick={onClose} />
          </div>
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 sm:px-5"
          style={{ paddingBottom: content.footer ? 16 : 'calc(env(safe-area-inset-bottom) + 24px)' }}
        >
          {content.children}
        </div>
        {content.footer && (
          <div className="hairline-t safe-bottom shrink-0 px-4 pt-3 sm:px-5">{content.footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
};

export interface DialogAction {
  label: string;
  onSelect: () => void;
  variant?: 'primary' | 'neutral' | 'danger' | 'tinted';
}

interface AlertDialogProps {
  open: boolean;
  title: string;
  message?: React.ReactNode;
  /** Escape and a tap outside run this */
  onDismiss: () => void;
  actions: DialogAction[];
  children?: React.ReactNode;
}

export const AlertDialog: React.FC<AlertDialogProps> = ({ open, title, message, onDismiss, actions, children }) => {
  const { mounted, state } = usePresence(open, 180);
  const panelRef = useRef<HTMLDivElement>(null);
  const content = useLastWhile(open, { title, message, actions, children });
  useOverlay(open, panelRef, onDismiss);

  if (!mounted) return null;

  return createPortal(
    <div
      className={cx(
        'fixed inset-0 z-[60] flex items-center justify-center p-5',
        state === 'closed' && 'pointer-events-none'
      )}
    >
      <div className="scrim absolute inset-0" data-state={state} onClick={onDismiss} />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-label={content.title}
        tabIndex={-1}
        data-state={state}
        className="dialog-panel hairline relative max-h-[86dvh] w-full max-w-[360px] overflow-y-auto rounded-sheet bg-surface p-5 shadow-float"
      >
        <h2 className="text-title2 text-ink">{content.title}</h2>
        {content.message && <div className="mt-2 text-body text-ink-2">{content.message}</div>}
        {content.children}
        <div className="mt-5 flex flex-col gap-2">
          {content.actions.map((action) => (
            <Button key={action.label} block variant={action.variant ?? 'neutral'} onClick={action.onSelect}>
              {action.label}
            </Button>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
};
