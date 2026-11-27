import type { LatestValue } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import { formatTimestamp } from '@/lib/format';

/** Text for a latest-value cell: the value and when it was recorded, or a marker if there is none. */
export function formatLatest(latest: LatestValue | undefined, status: LatestValuesStorage['status']): string {
  if (latest) return `${latest.value} (${formatTimestamp(latest.timestamp)})`;
  return status === 'pending' ? 'Loading…' : '—';
}
