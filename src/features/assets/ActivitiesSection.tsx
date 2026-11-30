import { ActivityDetail } from './ActivityDetail';
import { DetailSlot } from './DetailSlot';
import { ItemLink } from './ItemLink';
import { activityName } from './itemNames';
import { ListPanel } from './ListPanel';
import { Split } from './Split';
import { Timestamp } from './Timestamp';
import type { AssetsViewModel } from './useAssetsViewModel';

export function ActivitiesSection({ vm }: { vm: AssetsViewModel }) {
  return (
    <Split
      list={
        <ListPanel
          noun="activities"
          list={vm.activities}
          search={vm.search}
          onSearch={vm.setSearch}
          getKey={(activity) => activity.key}
          isSelected={(activity) => activity.key === vm.selectedActivityKey}
          columns={[
            {
              header: 'Activity',
              cell: (activity) => (
                <ItemLink
                  label={activityName(activity)}
                  pressed={activity.key === vm.selectedActivityKey}
                  onOpen={() => vm.selectActivity(activity.key)}
                />
              ),
            },
            { header: 'Start', cell: (activity) => <Timestamp value={activity.startTime} /> },
            { header: 'End', cell: (activity) => <Timestamp value={activity.endTime} /> },
          ]}
        />
      }
      detail={
        <DetailSlot
          detail={vm.selectedActivity}
          noun="activity"
          promptTitle="Select an activity"
          promptDescription="Pick an activity to see its assets, time series and files."
          render={(linked) => (
            <ActivityDetail
              linked={linked}
              latest={vm.latest}
              latestStatus={vm.latestStatus}
              onOpenAsset={vm.openAsset}
              onOpenTimeSeries={vm.openTimeSeries}
            />
          )}
        />
      }
    />
  );
}
