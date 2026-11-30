import { Tabs, TabsList, TabsPanel, TabsTrigger } from '@cognite/aura/components/tabs';

import { DetailCard } from './DetailCard';
import { DetailHeader } from './DetailHeader';
import { assetName } from './itemNames';
import { ActivitiesTable, FilesTable, TimeSeriesTable } from './LinkedTables';
import { TruncationNote } from './TruncationNote';

import type { LatestValue, LinkedAsset } from '@/cdf/types';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import { isAssetsTab, type AssetsTab } from '@/state/assetsState';

type AssetDetailProps = {
  linked: LinkedAsset;
  tab: AssetsTab;
  onTabChange: (tab: AssetsTab) => void;
  latest: ReadonlyMap<string, LatestValue>;
  latestStatus: LatestValuesStorage['status'];
  onOpenTimeSeries: (key: string) => void;
  onOpenActivity: (key: string) => void;
};

export function AssetDetail({
  linked,
  tab,
  onTabChange,
  latest,
  latestStatus,
  onOpenTimeSeries,
  onOpenActivity,
}: AssetDetailProps) {
  const { asset, timeSeries, activities, files } = linked;

  return (
    <DetailCard label={`Details for ${assetName(linked.asset)}`}>
      <DetailHeader
        title={assetName(linked.asset)}
        externalId={asset.ref.externalId}
        description={asset.description}
        tags={asset.tags}
      />
      <TruncationNote truncated={linked.truncated} />

      <Tabs value={tab} onValueChange={(value) => isAssetsTab(value) && onTabChange(value)}>
        <TabsList>
          <TabsTrigger value="timeSeries" badge={timeSeries.length}>
            Time series
          </TabsTrigger>
          <TabsTrigger value="activities" badge={activities.length}>
            Activities
          </TabsTrigger>
          <TabsTrigger value="files" badge={files.length}>
            Files
          </TabsTrigger>
        </TabsList>

        <TabsPanel value="timeSeries">
          <TimeSeriesTable
            items={timeSeries}
            latest={latest}
            latestStatus={latestStatus}
            onOpen={onOpenTimeSeries}
            emptyMessage="No time series linked to this asset."
          />
        </TabsPanel>

        <TabsPanel value="activities">
          <ActivitiesTable items={activities} onOpen={onOpenActivity} emptyMessage="No activities linked to this asset." />
        </TabsPanel>

        <TabsPanel value="files">
          <FilesTable items={files} emptyMessage="No files linked to this asset." />
        </TabsPanel>
      </Tabs>
    </DetailCard>
  );
}
