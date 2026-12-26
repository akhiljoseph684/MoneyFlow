import { AppError } from './AppError';

export type DateFilterPreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last7days'
  | 'last30days'
  | 'thisMonth'
  | 'custom';

const DAY_MS = 24 * 60 * 60 * 1000;

function parseYMD(value: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new AppError('Invalid date format. Use YYYY-MM-DD.', 400, 'INVALID_DATE');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new AppError('Invalid calendar date.', 400, 'INVALID_DATE');
  }
  return { year, month, day };
}

/**
 * Computes a UTC date range aligned with the caller's timezone offset
 * (JS Date.prototype.getTimezoneOffset(), e.g. -330 for IST UTC+05:30).
 */
export function buildDateRangeFilter(params: {
  dateFilter?: DateFilterPreset;
  startDate?: string;
  endDate?: string;
  tzOffset?: number;
}): { $gte?: Date; $lte?: Date } | null {
  const filter = params.dateFilter ?? 'all';
  if (filter === 'all') {
    return null;
  }

  // Clamp timezone offset to valid range (-14h to +14h)
  const tzOffsetMin =
    typeof params.tzOffset === 'number' && Number.isFinite(params.tzOffset)
      ? Math.max(-840, Math.min(840, Math.trunc(params.tzOffset)))
      : 0;
  const offsetMs = tzOffsetMin * 60 * 1000;

  const localNow = new Date(Date.now() - offsetMs);
  const startOfTodayUtc =
    Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()) + offsetMs;
  const endOfTodayUtc = startOfTodayUtc + DAY_MS - 1;

  switch (filter) {
    case 'today':
      return {
        $gte: new Date(startOfTodayUtc),
        $lte: new Date(endOfTodayUtc),
      };
    case 'yesterday':
      return {
        $gte: new Date(startOfTodayUtc - DAY_MS),
        $lte: new Date(startOfTodayUtc - 1),
      };
    case 'last7days':
      return {
        $gte: new Date(startOfTodayUtc - 6 * DAY_MS),
        $lte: new Date(endOfTodayUtc),
      };
    case 'last30days':
      return {
        $gte: new Date(startOfTodayUtc - 29 * DAY_MS),
        $lte: new Date(endOfTodayUtc),
      };
    case 'thisMonth': {
      const startOfMonthUtc =
        Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), 1) + offsetMs;
      return {
        $gte: new Date(startOfMonthUtc),
        $lte: new Date(endOfTodayUtc),
      };
    }
    case 'custom': {
      if (!params.startDate && !params.endDate) {
        throw new AppError(
          'Provide at least a start date or end date for custom date range.',
          400,
          'INVALID_DATE_RANGE'
        );
      }

      const range: { $gte?: Date; $lte?: Date } = {};
      if (params.startDate) {
        const { year, month, day } = parseYMD(params.startDate);
        range.$gte = new Date(Date.UTC(year, month - 1, day) + offsetMs);
      }
      if (params.endDate) {
        const { year, month, day } = parseYMD(params.endDate);
        range.$lte = new Date(Date.UTC(year, month - 1, day) + offsetMs + DAY_MS - 1);
      }

      if (range.$gte && range.$lte && range.$gte.getTime() > range.$lte.getTime()) {
        throw new AppError(
          'Start date cannot be later than end date.',
          400,
          'INVALID_DATE_RANGE'
        );
      }
      return range;
    }
    default:
      return null;
  }
}
