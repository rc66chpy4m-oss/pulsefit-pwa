/** YYYY-MM-DD in the user's own time zone. */
export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Local calendar day of a stored ISO timestamp.
 * Workouts are saved in UTC, so slicing the string files a session done at 00:30 in Paris under
 * the previous day.
 */
export function localDayOfIso(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? iso.slice(0, 10) : toLocalDateKey(parsed);
}

export function formatShortDate(isoOrKey: string): string {
  const key = isoOrKey.length > 10 ? localDayOfIso(isoOrKey) : isoOrKey;
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return isoOrKey;
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
