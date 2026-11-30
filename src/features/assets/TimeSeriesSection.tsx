import { DetailSlot } from './DetailSlot';
import { ItemLink } from './ItemLink';
import { timeSeriesName } from './itemNames';
import { ListPanel } from './ListPanel';
import { Split } from './Split';
import { TimeSeriesDetail } from './TimeSeriesDetail';
import { TypeBadge } from './TypeBadge';
import type { AssetsViewModel } from './useAssetsViewModel';

import { formatText } from '@/lib/format';

export function TimeSeriesSection({ vm }: { vm: AssetsViewModel }) {
  return (
    <Split
      list={
        <ListPanel
          noun="time series"
          list={vm.timeSeries}
          search={vm.search}
          onSearch={vm.setSearch}
          getKey={(series) => series.key}
          isSelected={(series) => series.key === vm.selectedTimeSeriesKey}
          columns={[
            {
              header: 'Time series',
              cell: (series) => (
                <ItemLink
                  label={timeSeriesName(series)}
                  pressed={series.key === vm.selectedTimeSeriesKey}
                  onOpen={() => vm.selectTimeSeries(series.key)}
                />
              ),
            },
            { header: 'Type', cell: (series) => <TypeBadge type={series.valueType} /> },
            { header: 'Unit', cell: (series) => formatText(series.sourceUnit) },
          ]}
        />
      }
      detail={
        <DetailSlot
          detail={vm.selectedTimeSeries}
          noun="time series"
          promptTitle="Select a time series"
          promptDescription="Pick a time series to see its trend, latest value, assets, activities and files."
          render={(linked) => (
            <TimeSeriesDetail
              linked={linked}
              latest={vm.latest}
              latestStatus={vm.latestStatus}
              series={vm.series}
              range={vm.range}
              onRangeChange={vm.setRange}
              onOpenAsset={vm.openAsset}
              onOpenActivity={vm.openActivity}
            />
          )}
        />
      }
    />
  );
}
