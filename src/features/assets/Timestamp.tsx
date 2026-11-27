import { formatTimestamp } from '@/lib/format';

/**
 * A UTC timestamp that may wrap between the date and the time, but never inside either, so narrow
 * columns stay tidy without forcing a horizontal scrollbar.
 */
export function Timestamp({ value }: { value: number | null }) {
  const text = formatTimestamp(value);
  const split = text.indexOf(' ');
  if (value === null || split === -1) return <>{text}</>;

  return (
    <>
      <span className="whitespace-nowrap">{text.slice(0, split)}</span> <span className="whitespace-nowrap">{text.slice(split + 1)}</span>
    </>
  );
}
