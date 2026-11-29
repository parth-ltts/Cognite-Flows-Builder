import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Button } from '@cognite/aura/components/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cognite/aura/components/collapsible';
import { EmptyState, EmptyStateDescription, EmptyStateTitle } from '@cognite/aura/components/empty-state';
import {
  SegmentedControl,
  SegmentedControlButton,
  SegmentedControlList,
} from '@cognite/aura/components/segmented-control';
import { Separator } from '@cognite/aura/components/separator';
import { Skeleton } from '@cognite/aura/components/skeleton';
import { IconCaretUpDown } from '@tabler/icons-react';

import { SeriesTable } from './SeriesTable';
import { CHART_HEIGHT, TimeSeriesChart } from './TimeSeriesChart';

import { RANGE_PRESETS, getPreset, isRangePreset, type RangePreset } from '@/cdf/chartRange';
import { describeSeries, summarize } from '@/cdf/seriesSummary';
import type { CdfTimeSeries, SeriesData } from '@/cdf/types';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import { formatNumber, formatTimestamp } from '@/lib/format';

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
            <Skeleton className="w-full" style={{ height: CHART_HEIGHT }} />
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
          <Body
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

type BodyProps = {
  data: SeriesData;
  plotted: boolean;
  summaryText: string;
  name: string;
  unit: string | null;
  valueType: CdfTimeSeries['valueType'];
  isStep: boolean | null;
  range: RangePreset;
  rangeDescription: string;
  isRefreshing: boolean;
};

function Body({
  data,
  plotted,
  summaryText,
  name,
  unit,
  isStep,
  range,
  rangeDescription,
  isRefreshing,
}: BodyProps) {
  if (data.kind === 'string') {
    return (
      <EmptyState>
        <EmptyStateTitle>Text values cannot be plotted</EmptyStateTitle>
        <EmptyStateDescription>This time series stores text. Its latest value is shown above.</EmptyStateDescription>
      </EmptyState>
    );
  }

  if (!plotted) {
    return (
      <EmptyState type="no-results">
        <EmptyStateTitle>No datapoints</EmptyStateTitle>
        <EmptyStateDescription>{emptyAdvice(rangeDescription, data.windowEnd)}</EmptyStateDescription>
      </EmptyState>
    );
  }

  // While a new range loads the previous chart stays put, dimmed: no skeleton, no layout jump.
  return (
    <div
      data-testid="series-frame"
      aria-busy={isRefreshing}
      className={isRefreshing ? 'flex flex-col gap-4 opacity-60 transition-opacity' : 'flex flex-col gap-4 transition-opacity'}
    >
      <TimeSeriesChart
        points={data.points}
        kind={data.kind}
        name={name}
        unit={unit}
        isStep={isStep === true}
        range={range}
        summary={summaryText}
      />
      <KeyFigures data={data} unit={unit} />
      <Collapsible>
        <CollapsibleTrigger className="w-full">
          <div className="flex w-full items-center justify-between gap-3 text-left">
            <span className="font-medium">Show data table</span>
            <IconCaretUpDown aria-hidden className="size-4 text-muted-foreground" />
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="max-h-80 overflow-y-auto pt-2">
            <SeriesTable points={data.points} kind={data.kind} unit={unit} />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

/** Why there is nothing to plot: either the series never had data, or this window happens to be empty. */
function emptyAdvice(rangeDescription: string, windowEnd: number | null): string {
  if (windowEnd === null) return 'This time series has no datapoints.';
  return `There are no datapoints in the ${rangeDescription}. Try a longer range.`;
}

function KeyFigures({ data, unit }: { data: SeriesData; unit: string | null }) {
  const summary = summarize(data.points);
  if (!summary) return null;

  const withUnit = (value: number) => (unit ? `${formatNumber(value)} ${unit}` : formatNumber(value));
  const figures: Array<[label: string, value: string]> =
    data.kind === 'state'
      ? [
          ['Last state', summary.last.label ?? formatNumber(summary.last.value)],
          ['Readings', String(summary.count)],
        ]
      : [
          ['Last', withUnit(summary.last.value)],
          ['Min', withUnit(summary.min)],
          ['Max', withUnit(summary.max)],
          ['Average', withUnit(summary.mean)],
        ];

  return (
    <ul aria-label="Key figures" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {figures.map(([label, value]) => (
        <li key={label} className="flex flex-col">
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="text-lg font-semibold">{value}</span>
        </li>
      ))}
    </ul>
  );
}
