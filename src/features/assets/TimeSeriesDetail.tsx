import { SeriesPanel } from './chart/SeriesPanel';
import { DetailCard } from './DetailCard';
import { DetailHeader } from './DetailHeader';
import { DetailSection } from './DetailSection';
import { timeSeriesName } from './itemNames';
import { formatLatest } from './latestCell';
import { ActivitiesTable, AssetsTable, FilesTable } from './LinkedTables';
import { TruncationNote } from './TruncationNote';

import type { RangePreset } from '@/cdf/chartRange';
import type { LatestValue, LinkedTimeSeries } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import { formatText } from '@/lib/format';

type TimeSeriesDetailProps = {
  linked: LinkedTimeSeries;
  latest: ReadonlyMap<string, LatestValue>;
  latestStatus: LatestValuesStorage['status'];
  series: SeriesStorage;
  range: RangePreset;
  onRangeChange: (range: RangePreset) => void;
  onOpenAsset: (key: string) => void;
  onOpenActivity: (key: string) => void;
};

export function TimeSeriesDetail({
  linked,
  latest,
  latestStatus,
  series,
  range,
  onRangeChange,
  onOpenAsset,
  onOpenActivity,
}: TimeSeriesDetailProps) {
  const { timeSeries, assets, activities, files } = linked;
  const stepLabel = timeSeries.isStep === null ? '—' : timeSeries.isStep ? 'Yes' : 'No';

  return (
    <DetailCard label={`Details for ${timeSeriesName(linked.timeSeries)}`}>
      <DetailHeader
        title={timeSeriesName(linked.timeSeries)}
        externalId={timeSeries.ref.externalId}
        description={timeSeries.description}
        tags={timeSeries.tags}
        facts={[
          ['Latest value', formatLatest(latest.get(timeSeries.key), latestStatus)],
          ['Type', formatText(timeSeries.valueType)],
          ['Unit', formatText(timeSeries.sourceUnit)],
          ['Step', stepLabel],
        ]}
      />

      <TruncationNote truncated={linked.truncated} />

      <SeriesPanel
        name={timeSeriesName(linked.timeSeries)}
        unit={timeSeries.sourceUnit}
        valueType={timeSeries.valueType}
        isStep={timeSeries.isStep}
        series={series}
        range={range}
        onRangeChange={onRangeChange}
      />

      <DetailSection title="Assets" count={assets.length}>
        <AssetsTable items={assets} onOpen={onOpenAsset} />
      </DetailSection>
      <DetailSection title="Activities" count={activities.length}>
        <ActivitiesTable items={activities} onOpen={onOpenActivity} emptyMessage="No activities use this time series." />
      </DetailSection>
      <DetailSection title="Files of its assets" count={files.length}>
        <FilesTable items={files} emptyMessage="No files linked to its assets." />
      </DetailSection>
    </DetailCard>
  );
}
