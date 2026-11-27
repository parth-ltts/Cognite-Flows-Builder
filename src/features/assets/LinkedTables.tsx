import { DataTable } from './DataTable';
import { ItemLink } from './ItemLink';
import { formatLatest } from './latestCell';
import { Timestamp } from './Timestamp';
import { TypeBadge } from './TypeBadge';

import type { CdfActivity, CdfAsset, CdfFile, CdfTimeSeries, LatestValue } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import { formatText } from '@/lib/format';

/** Tables of linked items shared by the asset, time series and activity details. */

type Named = { name: string | null; ref: { externalId: string } };
const nameOf = (item: Named): string => item.name ?? item.ref.externalId;

export function AssetsTable({ items, onOpen }: { items: CdfAsset[]; onOpen: (key: string) => void }) {
  return (
    <DataTable
      caption="Assets"
      rows={items}
      getKey={(row) => row.key}
      emptyMessage="No assets linked."
      columns={[
        { header: 'Name', cell: (row) => <ItemLink label={nameOf(row)} onOpen={() => onOpen(row.key)} /> },
        { header: 'External ID', cell: (row) => row.ref.externalId },
      ]}
    />
  );
}

type TimeSeriesTableProps = {
  items: CdfTimeSeries[];
  latest: ReadonlyMap<string, LatestValue>;
  latestStatus: LatestValuesStorage['status'];
  onOpen: (key: string) => void;
  emptyMessage?: string;
};

export function TimeSeriesTable({
  items,
  latest,
  latestStatus,
  onOpen,
  emptyMessage = 'No time series linked.',
}: TimeSeriesTableProps) {
  return (
    <DataTable
      caption="Time series"
      rows={items}
      getKey={(row) => row.key}
      emptyMessage={emptyMessage}
      columns={[
        { header: 'Name', cell: (row) => <ItemLink label={nameOf(row)} onOpen={() => onOpen(row.key)} /> },
        { header: 'External ID', cell: (row) => row.ref.externalId },
        { header: 'Type', cell: (row) => <TypeBadge type={row.valueType} /> },
        { header: 'Unit', cell: (row) => formatText(row.sourceUnit) },
        { header: 'Latest value', cell: (row) => formatLatest(latest.get(row.key), latestStatus) },
      ]}
    />
  );
}

export function ActivitiesTable({
  items,
  onOpen,
  emptyMessage = 'No activities linked.',
}: {
  items: CdfActivity[];
  onOpen: (key: string) => void;
  emptyMessage?: string;
}) {
  return (
    <DataTable
      caption="Activities"
      rows={items}
      getKey={(row) => row.key}
      emptyMessage={emptyMessage}
      columns={[
        { header: 'Name', cell: (row) => <ItemLink label={nameOf(row)} onOpen={() => onOpen(row.key)} /> },
        { header: 'Start', cell: (row) => <Timestamp value={row.startTime} /> },
        { header: 'End', cell: (row) => <Timestamp value={row.endTime} /> },
        { header: 'Time series', cell: (row) => row.timeSeries.length, align: 'right' },
      ]}
    />
  );
}

export function FilesTable({ items, emptyMessage = 'No files linked.' }: { items: CdfFile[]; emptyMessage?: string }) {
  return (
    <DataTable
      caption="Files"
      rows={items}
      getKey={(row) => row.key}
      emptyMessage={emptyMessage}
      columns={[
        { header: 'Name', cell: (row) => nameOf(row) },
        { header: 'Type', cell: (row) => formatText(row.mimeType) },
        { header: 'Directory', cell: (row) => formatText(row.directory) },
        { header: 'Uploaded', cell: (row) => <Timestamp value={row.uploadedTime} /> },
      ]}
    />
  );
}
