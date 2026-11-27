import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Button } from '@cognite/aura/components/button';
import { Card, CardContent } from '@cognite/aura/components/card';
import { EmptyState, EmptyStateDescription, EmptyStateTitle } from '@cognite/aura/components/empty-state';
import { Search } from '@cognite/aura/components/search';
import { Tabs, TabsList, TabsPanel, TabsTrigger } from '@cognite/aura/components/tabs';
import type { ReactNode } from 'react';

import { ActivityDetail } from './ActivityDetail';
import { AssetDetail } from './AssetDetail';
import { DataTable, type Column } from './DataTable';
import { activityName, assetName, timeSeriesName } from './filterItems';
import { ItemLink } from './ItemLink';
import { LoadingView } from './LoadingView';
import { StatTile } from './StatTile';
import { TimeSeriesDetail } from './TimeSeriesDetail';
import { Timestamp } from './Timestamp';
import { TypeBadge } from './TypeBadge';
import { useAssetsViewModel } from './useAssetsViewModel';

import { truncate } from '@/lib/truncate';
import { isBrowseView } from '@/state/assetsState';

/** Rendering thousands of table rows makes the page sluggish; the search narrows the rest down. */
export const MAX_LIST_ROWS = 500;

const SELECTED_ROW_CLASS = 'bg-muted-background';

export function AssetsView() {
  const vm = useAssetsViewModel();

  if (vm.status === 'loading') {
    return (
      <Page>
        <LoadingView />
      </Page>
    );
  }

  if (vm.status === 'error') {
    return (
      <Page>
        <Alert variant="error">
          <AlertDescription>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{vm.errorMessage}</span>
              <Button variant="outline" size="sm" onClick={vm.retry}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </Page>
    );
  }

  const totals = vm.totals;
  if (!totals || totals.assets + totals.timeSeries + totals.activities + totals.files === 0) {
    return (
      <Page>
        <EmptyState type="no-results">
          <EmptyStateTitle>No data found</EmptyStateTitle>
          <EmptyStateDescription>
            This project has no instances of the CogniteAsset, CogniteTimeSeries, CogniteActivity or CogniteFile views.
          </EmptyStateDescription>
        </EmptyState>
      </Page>
    );
  }

  return (
    <Page>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-medium">Assets 360</h1>
        <p className="max-w-prose text-muted-foreground">
          Assets, time series, activities and files from the Cognite Core Data Model, linked together.
        </p>
      </header>

      <ul aria-label="Totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Assets" value={totals.assets} />
        <StatTile label="Time series" value={totals.timeSeries} />
        <StatTile label="Activities" value={totals.activities} />
        <StatTile label="Files" value={totals.files} />
      </ul>

      {vm.unlinked && hasUnlinked(vm.unlinked) ? (
        <Alert variant="info">
          <AlertDescription>
            Not linked to any asset: {vm.unlinked.timeSeries} time series, {vm.unlinked.activities} activities,{' '}
            {vm.unlinked.files} files.
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs value={vm.view} onValueChange={(value) => isBrowseView(value) && vm.setView(value)}>
        <TabsList aria-label="Browse by">
          <TabsTrigger value="assets" badge={totals.assets}>
            Assets
          </TabsTrigger>
          <TabsTrigger value="timeSeries" badge={totals.timeSeries}>
            Time series
          </TabsTrigger>
          <TabsTrigger value="activities" badge={totals.activities}>
            Activities
          </TabsTrigger>
        </TabsList>

        <TabsPanel value="assets">
          <Split
            list={
              <ListPanel
                noun="assets"
                search={vm.search}
                onSearch={vm.setSearch}
                rows={vm.assets}
                getKey={(row) => row.asset.key}
                isSelected={(row) => vm.selectedAsset?.asset.key === row.asset.key}
                columns={[
                  {
                    header: 'Asset',
                    cell: (row) => (
                      <ItemLink
                        label={assetName(row)}
                        pressed={vm.selectedAsset?.asset.key === row.asset.key}
                        onOpen={() => vm.selectAsset(row.asset.key)}
                      />
                    ),
                  },
                  { header: 'Time series', cell: (row) => row.timeSeries.length, align: 'right' },
                  { header: 'Activities', cell: (row) => row.activities.length, align: 'right' },
                  { header: 'Files', cell: (row) => row.files.length, align: 'right' },
                ]}
              />
            }
            detail={
              vm.selectedAsset ? (
                <AssetDetail
                  linked={vm.selectedAsset}
                  tab={vm.tab}
                  onTabChange={vm.setTab}
                  latest={vm.latest}
                  latestStatus={vm.latestStatus}
                  onOpenTimeSeries={vm.openTimeSeries}
                  onOpenActivity={vm.openActivity}
                />
              ) : (
                <SelectPrompt title="Select an asset" description="Pick an asset to see its time series, activities and files." />
              )
            }
          />
        </TabsPanel>

        <TabsPanel value="timeSeries">
          <Split
            list={
              <ListPanel
                noun="time series"
                search={vm.search}
                onSearch={vm.setSearch}
                rows={vm.timeSeries}
                getKey={(row) => row.timeSeries.key}
                isSelected={(row) => vm.selectedTimeSeries?.timeSeries.key === row.timeSeries.key}
                columns={[
                  {
                    header: 'Time series',
                    cell: (row) => (
                      <ItemLink
                        label={timeSeriesName(row)}
                        pressed={vm.selectedTimeSeries?.timeSeries.key === row.timeSeries.key}
                        onOpen={() => vm.selectTimeSeries(row.timeSeries.key)}
                      />
                    ),
                  },
                  { header: 'Type', cell: (row) => <TypeBadge type={row.timeSeries.valueType} /> },
                  { header: 'Assets', cell: (row) => row.assets.length, align: 'right' },
                ]}
              />
            }
            detail={
              vm.selectedTimeSeries ? (
                <TimeSeriesDetail
                  linked={vm.selectedTimeSeries}
                  latest={vm.latest}
                  latestStatus={vm.latestStatus}
                  series={vm.series}
                  range={vm.range}
                  onRangeChange={vm.setRange}
                  lastDatapointAt={vm.lastDatapointAt}
                  suggestedRange={vm.suggestedRange}
                  onOpenAsset={vm.openAsset}
                  onOpenActivity={vm.openActivity}
                />
              ) : (
                <SelectPrompt
                  title="Select a time series"
                  description="Pick a time series to see its trend, latest value, assets, activities and files."
                />
              )
            }
          />
        </TabsPanel>

        <TabsPanel value="activities">
          <Split
            list={
              <ListPanel
                noun="activities"
                search={vm.search}
                onSearch={vm.setSearch}
                rows={vm.activities}
                getKey={(row) => row.activity.key}
                isSelected={(row) => vm.selectedActivity?.activity.key === row.activity.key}
                columns={[
                  {
                    header: 'Activity',
                    cell: (row) => (
                      <ItemLink
                        label={activityName(row)}
                        pressed={vm.selectedActivity?.activity.key === row.activity.key}
                        onOpen={() => vm.selectActivity(row.activity.key)}
                      />
                    ),
                  },
                  { header: 'Start', cell: (row) => <Timestamp value={row.activity.startTime} /> },
                  { header: 'Time series', cell: (row) => row.timeSeries.length, align: 'right' },
                  { header: 'Assets', cell: (row) => row.assets.length, align: 'right' },
                ]}
              />
            }
            detail={
              vm.selectedActivity ? (
                <ActivityDetail
                  linked={vm.selectedActivity}
                  latest={vm.latest}
                  latestStatus={vm.latestStatus}
                  onOpenAsset={vm.openAsset}
                  onOpenTimeSeries={vm.openTimeSeries}
                />
              ) : (
                <SelectPrompt title="Select an activity" description="Pick an activity to see its assets, time series and files." />
              )
            }
          />
        </TabsPanel>
      </Tabs>
    </Page>
  );
}

type ListPanelProps<T> = {
  /** Plural name used in labels, e.g. "time series". */
  noun: string;
  search: string;
  onSearch: (search: string) => void;
  rows: T[];
  columns: Column<T>[];
  getKey: (row: T) => string;
  isSelected: (row: T) => boolean;
};

function ListPanel<T>({ noun, search, onSearch, rows, columns, getKey, isSelected }: ListPanelProps<T>) {
  const { items, hidden } = truncate(rows, MAX_LIST_ROWS);

  return (
    <section aria-label={`List of ${noun}`}>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <Search
            aria-label={`Search ${noun}`}
            placeholder="Search by name, ID, description or tag"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            onClear={() => onSearch('')}
          />
          <div className="max-h-[60vh] overflow-y-auto">
            <DataTable
              caption={noun}
              rows={items}
              getKey={getKey}
              getRowClassName={(row) => (isSelected(row) ? SELECTED_ROW_CLASS : undefined)}
              emptyMessage={`No ${noun} match your search.`}
              columns={columns}
            />
          </div>
          {hidden > 0 ? (
            <p className="text-sm text-muted-foreground">{`${hidden} more not shown. Refine your search to find them.`}</p>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}

function Split({ list, detail }: { list: ReactNode; detail: ReactNode }) {
  return (
    <div className="grid items-start gap-6 pt-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {list}
      {detail}
    </div>
  );
}

function SelectPrompt({ title, description }: { title: string; description: string }) {
  return (
    <EmptyState type="new-object">
      <EmptyStateTitle>{title}</EmptyStateTitle>
      <EmptyStateDescription>{description}</EmptyStateDescription>
    </EmptyState>
  );
}

function Page({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-base-background text-base-foreground">
      <div className="mx-auto flex w-full max-w-[min(100%,var(--container-8xl))] flex-col gap-6 p-4 sm:p-8">{children}</div>
    </main>
  );
}

function hasUnlinked(unlinked: { timeSeries: number; activities: number; files: number }): boolean {
  return unlinked.timeSeries + unlinked.activities + unlinked.files > 0;
}
