import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Button } from '@cognite/aura/components/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cognite/aura/components/collapsible';
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateTitle,
} from '@cognite/aura/components/empty-state';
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
  /** When the series last had a datapoint, if known: explains an empty range. */
  lastDatapointAt: number | null;
  /** The shortest range that reaches that datapoint, if there is one. */
  suggestedRange: RangePreset | null;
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
  lastDatapointAt,
  suggestedRange,
}: SeriesPanelProps) {
  if (series.status === 'idle') return null;

  const preset = getPreset(range);
  const data = series.data;
  const plotted = data && data.points.length > 0 ? data : null;
  const summary = plotted ? summarize(plotted.points) : null;
  const caption = plotted
    ? describeSeries({ name, unit, kind: plotted.kind, summary, rangeDescription: preset.description })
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
            rangeDescription={preset.description}
            isRefreshing={series.isRefreshing}
            lastDatapointAt={lastDatapointAt}
            suggestedRange={suggestedRange}
            onRangeChange={onRangeChange}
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
  lastDatapointAt: number | null;
  suggestedRange: RangePreset | null;
  onRangeChange: (range: RangePreset) => void;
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
  lastDatapointAt,
  suggestedRange,
  onRangeChange,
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
        <EmptyStateDescription>{emptyAdvice(rangeDescription, lastDatapointAt, suggestedRange)}</EmptyStateDescription>
        {suggestedRange ? (
          <EmptyStateActions>
            <Button variant="outline" size="sm" onClick={() => onRangeChange(suggestedRange)}>
              {`Show ${getPreset(suggestedRange).description}`}
            </Button>
          </EmptyStateActions>
        ) : null}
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

/** Why the range is empty and what to do about it, using when the series last had data if known. */
function emptyAdvice(rangeDescription: string, lastDatapointAt: number | null, suggestedRange: RangePreset | null): string {
  const base = `There are no datapoints in ${rangeDescription}.`;
  if (lastDatapointAt === null) return `${base} Try a longer range.`;
  const last = `The latest datapoint is from ${formatTimestamp(lastDatapointAt)}`;
  return suggestedRange ? `${base} ${last}.` : `${base} ${last}, which is older than the longest range.`;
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
