import { ComponentType, LazyExoticComponent, lazy } from 'react';

const RELOAD_FLAG = 'pulsefit_chunk_reload';

/**
 * React.lazy plus two things a PWA needs:
 * - preload(), called when the app is idle, so opening a tab is instant;
 * - one automatic reload when a file from a previous deployment no longer exists.
 */
export function lazyView<P>(
  load: () => Promise<ComponentType<P>>
): LazyExoticComponent<ComponentType<P>> & { preload: () => void } {
  const loadModule = async () => {
    try {
      const component = await load();
      sessionStorage.removeItem(RELOAD_FLAG);
      return { default: component };
    } catch (error) {
      if (navigator.onLine && !sessionStorage.getItem(RELOAD_FLAG)) {
        sessionStorage.setItem(RELOAD_FLAG, '1');
        window.location.reload();
        // The page is going away: stay pending instead of flashing an error
        return new Promise<never>(() => undefined);
      }
      throw error;
    }
  };

  const component = lazy(loadModule) as LazyExoticComponent<ComponentType<P>> & {
    preload: () => void;
  };
  component.preload = () => {
    load().catch(() => undefined);
  };
  return component;
}

export function whenIdle(task: () => void): void {
  if ('requestIdleCallback' in window) window.requestIdleCallback(task, { timeout: 3000 });
  else setTimeout(task, 1200);
}
