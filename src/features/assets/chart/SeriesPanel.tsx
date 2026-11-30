import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Button } from '@cognite/aura/components/button';
import {
  SegmentedControl,
  SegmentedControlButton,
  SegmentedControlList,
} from '@cognite/aura/components/segmented-control';
import { Separator } from '@cognite/aura/components/separator';
import { Skeleton } from '@cognite/aura/components/skeleton';

import { SeriesBody } from './SeriesBody';

import { RANGE_PRESETS, getPreset, isRangePreset, type RangePreset } from '@/cdf/chartRange';
import { describeSeries, summarize } from '@/cdf/seriesSummary';
import type { CdfTimeSeries } from '@/cdf/types';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import { formatTimestamp } from '@/lib/format';

type SeriesPanelProps = {
  name: string;
  unit: string | null;
  valueType: CdfTimeSeries['valueType'];
  isStep: boolean | null;
  series: SeriesStorage;
  range: RangePreset;
  onRangeChange: (range: RangePreset) => void;
};

/** Trend of the selected time series: range control above, then the chart, key figures and table. */
export function SeriesPanel({
  name,
  unit,
  valueType,
  isStep,
  series,
  range,
  onRangeChange,
}: SeriesPanelProps) {
  if (series.status === 'idle') return null;

  const preset = getPreset(range);
  const data = series.data;
  // The window ends at the series' latest datapoint, so say where, rather than claiming "the last 24 hours".
  const windowDescription = data?.windowEnd != null ? `${preset.span} up to ${formatTimestamp(data.windowEnd)}` : preset.description;
  const plotted = data && data.points.length > 0 ? data : null;
  const summary = plotted ? summarize(plotted.points) : null;
  const caption = plotted
    ? describeSeries({ name, unit, kind: plotted.kind, summary, rangeDescription: windowDescription })
    : valueType === 'string'
      ? 'Text time series are not plotted.'
      : 'Datapoints of this time series over time.';

  return (
    <section aria-label="Trend" className="flex flex-col gap-4">
      <Separator />
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Trend</h3>
        <p className="max-w-prose text-muted-foreground">{caption}</p>
      </div>
      <div className="flex flex-col gap-4">
        {valueType === 'string' ? null : (
          <SegmentedControl value={range} onValueChange={(value) => isRangePreset(value) && onRangeChange(value)}>
            <SegmentedControlList size="small" aria-label="Time range">
              {RANGE_PRESETS.map((option) => (
                <SegmentedControlButton key={option.value} value={option.value}>
                  {option.label}
                </SegmentedControlButton>
              ))}
            </SegmentedControlList>
          </SegmentedControl>
        )}

        {series.status === 'pending' ? (
          <div role="status" aria-label="Loading chart">
            {/* h-65 = 260px, the chart height, so the layout does not jump when the chart arrives. */}
            <Skeleton className="h-65 w-full" />
          </div>
        ) : null}

        {series.status === 'error' ? (
          <Alert variant="error">
            <AlertDescription>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Could not load the datapoints of this time series.</span>
                <Button variant="outline" size="sm" onClick={series.refetch}>
                  Retry
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        {series.status === 'success' && data ? (
          <SeriesBody
            data={data}
            plotted={plotted !== null}
            summaryText={caption}
            name={name}
            unit={unit}
            valueType={valueType}
            isStep={isStep}
            range={range}
            rangeDescription={windowDescription}
            isRefreshing={series.isRefreshing}
          />
        ) : null}
      </div>
    </section>
  );
}
