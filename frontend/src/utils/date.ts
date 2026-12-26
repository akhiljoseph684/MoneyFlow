export function getTodayInputValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Converts a YYYY-MM-DD input date to an ISO string safely anchored to the user's
 * local day (current time if today, local noon otherwise) so it never shifts day across UTC.
 */
export function toTransactionISO(dateValue: string): string {
  const today = getTodayInputValue();
  const [y, m, d] = dateValue.split('-').map(Number);
  if (dateValue === today) {
    const now = new Date();
    return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).toISOString();
  }
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

export function formatDisplayDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getClientTimezoneOffset(): number {
  return new Date().getTimezoneOffset();
}
