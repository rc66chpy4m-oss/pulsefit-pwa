import { useEffect, useRef, useState } from 'react';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(REDUCED_QUERY).matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_QUERY);
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Keeps an element mounted while its exit animation plays. */
export function usePresence(
  open: boolean,
  exitMs: number
): { mounted: boolean; state: 'open' | 'closed' } {
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const id = window.setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : exitMs);
    return () => window.clearTimeout(id);
  }, [open, exitMs]);

  return { mounted: open || mounted, state: open ? 'open' : 'closed' };
}

/** Returns the last value seen while `active`, so closing content does not vanish mid-animation. */
export function useLastWhile<T>(active: boolean, value: T): T {
  const last = useRef(value);
  if (active) last.current = value;
  return last.current;
}
