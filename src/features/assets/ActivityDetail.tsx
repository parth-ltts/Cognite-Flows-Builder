import { DetailCard } from './DetailCard';
import { DetailHeader } from './DetailHeader';
import { DetailSection } from './DetailSection';
import { activityName } from './itemNames';
import { AssetsTable, FilesTable, TimeSeriesTable } from './LinkedTables';
import { TruncationNote } from './TruncationNote';

import type { LatestValue, LinkedActivity } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import { formatTimestamp } from '@/lib/format';

type ActivityDetailProps = {
  linked: LinkedActivity;
  latest: ReadonlyMap<string, LatestValue>;
  latestStatus: LatestValuesStorage['status'];
  onOpenAsset: (key: string) => void;
  onOpenTimeSeries: (key: string) => void;
};

export function ActivityDetail({ linked, latest, latestStatus, onOpenAsset, onOpenTimeSeries }: ActivityDetailProps) {
  const { activity, assets, timeSeries, files } = linked;

  return (
    <DetailCard label={`Details for ${activityName(linked.activity)}`}>
      <DetailHeader
        title={activityName(linked.activity)}
        externalId={activity.ref.externalId}
        description={activity.description}
        tags={activity.tags}
        facts={[
          ['Start', formatTimestamp(activity.startTime)],
          ['End', formatTimestamp(activity.endTime)],
          ['Scheduled start', formatTimestamp(activity.scheduledStartTime)],
          ['Scheduled end', formatTimestamp(activity.scheduledEndTime)],
        ]}
      />
      <TruncationNote truncated={linked.truncated} />

      <DetailSection title="Assets" count={assets.length}>
        <AssetsTable items={assets} onOpen={onOpenAsset} />
      </DetailSection>
      <DetailSection title="Time series" count={timeSeries.length}>
        <TimeSeriesTable
          items={timeSeries}
          latest={latest}
          latestStatus={latestStatus}
          onOpen={onOpenTimeSeries}
          emptyMessage="This activity is not related to any time series."
        />
      </DetailSection>
      <DetailSection title="Files of its assets" count={files.length}>
        <FilesTable items={files} emptyMessage="No files linked to its assets." />
      </DetailSection>
    </DetailCard>
  );
}
