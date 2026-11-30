import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cognite/aura/components/collapsible';
import { EmptyState, EmptyStateDescription, EmptyStateTitle } from '@cognite/aura/components/empty-state';
import { IconCaretUpDown } from '@tabler/icons-react';

import { SeriesTable } from './SeriesTable';
import { TimeSeriesChart } from './TimeSeriesChart';

import type { RangePreset } from '@/cdf/chartRange';
import { summarize } from '@/cdf/seriesSummary';
import type { CdfTimeSeries, SeriesData } from '@/cdf/types';
import { formatNumber } from '@/lib/format';

type SeriesBodyProps = {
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

export function SeriesBody({
  data,
  plotted,
  summaryText,
  name,
  unit,
  isStep,
  range,
  rangeDescription,
  isRefreshing,
}: SeriesBodyProps) {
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
      role="group"
      aria-label="Chart and key figures"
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
