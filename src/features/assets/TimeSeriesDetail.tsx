import { SeriesPanel } from './chart/SeriesPanel';
import { DetailCard } from './DetailCard';
import { DetailHeader } from './DetailHeader';
import { DetailSection } from './DetailSection';
import { timeSeriesName } from './filterItems';
import { formatLatest } from './latestCell';
import { ActivitiesTable, AssetsTable, FilesTable } from './LinkedTables';

import type { RangePreset } from '@/cdf/chartRange';
import type { LinkedTimeSeries } from '@/cdf/linkDataset';
import type { LatestValue } from '@/cdf/types';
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
  lastDatapointAt: number | null;
  suggestedRange: RangePreset | null;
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
  lastDatapointAt,
  suggestedRange,
  onOpenAsset,
  onOpenActivity,
}: TimeSeriesDetailProps) {
  const { timeSeries, assets, activities, files } = linked;
  const stepLabel = timeSeries.isStep === null ? '—' : timeSeries.isStep ? 'Yes' : 'No';

  return (
    <DetailCard label={`Details for ${timeSeriesName(linked)}`}>
      <DetailHeader
        title={timeSeriesName(linked)}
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

      <SeriesPanel
        name={timeSeriesName(linked)}
        unit={timeSeries.sourceUnit}
        valueType={timeSeries.valueType}
        isStep={timeSeries.isStep}
        series={series}
        range={range}
        onRangeChange={onRangeChange}
        lastDatapointAt={lastDatapointAt}
        suggestedRange={suggestedRange}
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
