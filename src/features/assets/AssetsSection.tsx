import { AssetDetail } from './AssetDetail';
import { DetailSlot } from './DetailSlot';
import { ItemLink } from './ItemLink';
import { assetName } from './itemNames';
import { ListPanel } from './ListPanel';
import { Split } from './Split';
import type { AssetsViewModel } from './useAssetsViewModel';

export function AssetsSection({ vm }: { vm: AssetsViewModel }) {
  return (
    <Split
      list={
        <ListPanel
          noun="assets"
          list={vm.assets}
          search={vm.search}
          onSearch={vm.setSearch}
          getKey={(asset) => asset.key}
          isSelected={(asset) => asset.key === vm.selectedAssetKey}
          columns={[
            {
              header: 'Asset',
              cell: (asset) => (
                <ItemLink label={assetName(asset)} pressed={asset.key === vm.selectedAssetKey} onOpen={() => vm.selectAsset(asset.key)} />
              ),
            },
            { header: 'External ID', cell: (asset) => asset.ref.externalId },
          ]}
        />
      }
      detail={
        <DetailSlot
          detail={vm.selectedAsset}
          noun="asset"
          promptTitle="Select an asset"
          promptDescription="Pick an asset to see its time series, activities and files."
          render={(linked) => (
            <AssetDetail
              linked={linked}
              tab={vm.tab}
              onTabChange={vm.setTab}
              latest={vm.latest}
              latestStatus={vm.latestStatus}
              onOpenTimeSeries={vm.openTimeSeries}
              onOpenActivity={vm.openActivity}
            />
          )}
        />
      }
    />
  );
}
