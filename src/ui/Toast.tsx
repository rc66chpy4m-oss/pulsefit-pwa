import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../lib/cx';
import { useLastWhile, usePresence } from '../lib/motion';

/** One message at a time. A new one restarts the timer, so it is never cut short by the last. */
export function useToast(durationMs = 3500): { message: string | null; notify: (text: string) => void } {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const notify = useCallback(
    (text: string) => {
      window.clearTimeout(timer.current);
      setMessage(text);
      timer.current = window.setTimeout(() => setMessage(null), durationMs);
    },
    [durationMs]
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { message, notify };
}

interface ToastProps {
  message: string | null;
  action?: { label: string; onSelect: () => void };
  /** Distance from the bottom of the screen. Omit to sit right above the parent, e.g. a pinned bar */
  offset?: number;
}

export const Toast: React.FC<ToastProps> = ({ message, action, offset }) => {
  const open = message !== null;
  const { mounted, state } = usePresence(open, 200);
  const content = useLastWhile(open, { message, action });

  const anchored = offset === undefined;

  const toast = (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        'pointer-events-none inset-x-4 z-[70] flex justify-center',
        anchored ? 'absolute bottom-full mb-3' : 'fixed'
      )}
      style={anchored ? undefined : { bottom: `calc(env(safe-area-inset-bottom) + ${offset}px)` }}
    >
      {mounted && (
        <div
          data-state={state}
          className="toast hairline pointer-events-auto flex max-w-md items-center gap-3 rounded-ctl bg-raised px-4 py-2.5 text-sub font-medium text-ink shadow-float"
        >
          <span className="min-w-0 py-1">{content.message}</span>
          {content.action && (
            <button
              type="button"
              onClick={content.action.onSelect}
              className="press hit-44 shrink-0 rounded-chip px-2 py-1.5 font-semibold text-accent-ink"
            >
              {content.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
  return anchored ? toast : createPortal(toast, document.body);
};
