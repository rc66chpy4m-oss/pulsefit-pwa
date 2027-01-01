type Tick = (deltaMs: number) => void;

/**
 * One animation loop for every figure on the page. It stops completely when nobody listens, and
 * browsers already suspend it in background tabs.
 */
const listeners = new Set<Tick>();
let frame = 0;
let last = 0;

function loop(now: number): void {
  // After a suspended tab, continue instead of jumping ahead
  const delta = last ? Math.min(64, now - last) : 16;
  last = now;
  for (const listener of [...listeners]) listener(delta);
  frame = listeners.size > 0 ? requestAnimationFrame(loop) : 0;
  if (!frame) last = 0;
}

export function onTick(listener: Tick): () => void {
  listeners.add(listener);
  if (!frame) frame = requestAnimationFrame(loop);
  return () => {
    listeners.delete(listener);
  };
}
