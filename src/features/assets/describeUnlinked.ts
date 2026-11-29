import { formatCount } from '@/lib/format';

type Unlinked = { timeSeries: number; activities: number; files: number };

const part = (count: number, singular: string, plural: string) => `${formatCount(count)} ${count === 1 ? singular : plural}`;

/** A sentence naming only the kinds of item that have no asset, or null when every item is linked. */
export function describeUnlinked({ timeSeries, activities, files }: Unlinked): string | null {
  const parts = [
    timeSeries > 0 ? part(timeSeries, 'time series', 'time series') : null,
    activities > 0 ? part(activities, 'activity', 'activities') : null,
    files > 0 ? part(files, 'file', 'files') : null,
  ].filter((text): text is string => text !== null);

  if (parts.length === 0) return null;
  const last = parts[parts.length - 1];
  const list = parts.length === 1 ? last : `${parts.slice(0, -1).join(', ')} and ${last}`;
  return `Not linked to any asset: ${list}.`;
}
