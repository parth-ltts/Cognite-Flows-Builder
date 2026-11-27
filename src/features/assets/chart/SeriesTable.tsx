import { useMemo } from 'react';

import { DataTable, type Column } from '../DataTable';
import { Timestamp } from '../Timestamp';

import type { SeriesKind, SeriesPoint } from '@/cdf/types';
import { formatNumber, formatText } from '@/lib/format';
import { truncate } from '@/lib/truncate';

/** A table longer than this is unreadable; the chart already shows the whole span. */
export const MAX_TABLE_ROWS = 500;

type SeriesTableProps = {
  points: SeriesPoint[];
  kind: SeriesKind;
  unit: string | null;
};

/** Table twin of the chart: every plotted value, reachable without a pointer. Newest first. */
export function SeriesTable({ points, kind, unit }: SeriesTableProps) {
  const { items, hidden } = useMemo(() => truncate([...points].reverse(), MAX_TABLE_ROWS), [points]);

  const valueText = (point: SeriesPoint) => (unit ? `${formatNumber(point.value)} ${unit}` : formatNumber(point.value));
  const columns: Column<SeriesPoint>[] =
    kind === 'state'
      ? [
          { header: 'Time', cell: (point) => <Timestamp value={point.timestamp} /> },
          { header: 'State', cell: (point) => formatText(point.label) },
          { header: 'Value', cell: (point) => formatNumber(point.value) },
        ]
      : [
          { header: 'Time', cell: (point) => <Timestamp value={point.timestamp} /> },
          { header: 'Value', cell: valueText, align: 'right' },
        ];

  return (
    <div className="flex flex-col gap-2">
      <DataTable
        caption="Datapoints"
        rows={items}
        getKey={(point) => String(point.timestamp)}
        columns={columns}
        emptyMessage="No datapoints."
      />
      {hidden > 0 ? (
        <p className="text-sm text-muted-foreground">{`${hidden} older ${hidden === 1 ? 'datapoint' : 'datapoints'} not shown.`}</p>
      ) : null}
    </div>
  );
}
