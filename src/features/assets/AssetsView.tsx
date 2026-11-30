import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Button } from '@cognite/aura/components/button';
import { EmptyState, EmptyStateDescription, EmptyStateTitle } from '@cognite/aura/components/empty-state';
import { Tabs, TabsList, TabsPanel, TabsTrigger } from '@cognite/aura/components/tabs';
import type { ReactNode } from 'react';

import { ActivitiesSection } from './ActivitiesSection';
import { AssetsSection } from './AssetsSection';
import { describeUnlinked } from './describeUnlinked';
import { LoadingView } from './LoadingView';
import { StatTile } from './StatTile';
import { TimeSeriesSection } from './TimeSeriesSection';
import { useAssetsViewModel } from './useAssetsViewModel';

import { isBrowseView } from '@/state/assetsState';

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

  const unlinkedMessage = vm.unlinked ? describeUnlinked(vm.unlinked) : null;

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

      {unlinkedMessage ? (
        <Alert variant="info">
          <AlertDescription>{unlinkedMessage}</AlertDescription>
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
          <AssetsSection vm={vm} />
        </TabsPanel>
        <TabsPanel value="timeSeries">
          <TimeSeriesSection vm={vm} />
        </TabsPanel>
        <TabsPanel value="activities">
          <ActivitiesSection vm={vm} />
        </TabsPanel>
      </Tabs>
    </Page>
  );
}

function Page({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-base-background text-base-foreground">
      <div className="mx-auto flex w-full max-w-[min(100%,var(--container-8xl))] flex-col gap-6 p-4 sm:p-8">{children}</div>
    </main>
  );
}
