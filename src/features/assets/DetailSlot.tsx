import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Button } from '@cognite/aura/components/button';
import { Card, CardContent } from '@cognite/aura/components/card';
import { EmptyState, EmptyStateDescription, EmptyStateTitle } from '@cognite/aura/components/empty-state';
import { Skeleton } from '@cognite/aura/components/skeleton';
import type { ReactNode } from 'react';

import type { DetailStorage } from '@/cdf/useDetailStorage';

type DetailSlotProps<T> = {
  detail: DetailStorage<T>;
  /** Singular name used in messages, e.g. "time series". */
  noun: string;
  promptTitle: string;
  promptDescription: string;
  render: (data: T) => ReactNode;
};

const SKELETON_LINES = [0, 1, 2, 3];

/** The right-hand side of a list: a prompt, the loading and error states, or the loaded details. */
export function DetailSlot<T>({ detail, noun, promptTitle, promptDescription, render }: DetailSlotProps<T>) {
  switch (detail.status) {
    case 'idle':
      return (
        <EmptyState type="new-object">
          <EmptyStateTitle>{promptTitle}</EmptyStateTitle>
          <EmptyStateDescription>{promptDescription}</EmptyStateDescription>
        </EmptyState>
      );
    case 'loading':
      return (
        <Card>
          <CardContent className="flex flex-col gap-3">
            <div role="status" aria-label="Loading details" className="flex flex-col gap-3">
              <Skeleton className="h-7 w-2/3" />
              {SKELETON_LINES.map((line) => (
                <Skeleton key={line} className="h-5 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      );
    case 'error':
      return (
        <Alert variant="error">
          <AlertDescription>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{`Could not load the details of this ${noun}.`}</span>
              <Button variant="outline" size="sm" onClick={detail.refetch}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      );
    case 'not-found':
      return (
        <EmptyState type="not-found">
          <EmptyStateTitle>{`${noun.charAt(0).toUpperCase()}${noun.slice(1)} not found`}</EmptyStateTitle>
          <EmptyStateDescription>It may have been deleted, or you may not have access to it.</EmptyStateDescription>
        </EmptyState>
      );
    case 'ready':
      return <>{detail.data ? render(detail.data) : null}</>;
  }
}
