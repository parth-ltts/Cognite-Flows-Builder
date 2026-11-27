import { Card, CardContent } from '@cognite/aura/components/card';
import { Loader } from '@cognite/aura/components/loader';
import { Skeleton } from '@cognite/aura/components/skeleton';

const TILES = ['assets', 'time series', 'activities', 'files'];
const ROWS = [0, 1, 2, 3, 4, 5];

/** Placeholder with the shape of the loaded page: the layout does not jump when the data arrives. */
export function LoadingView() {
  return (
    <div aria-label="Loading assets" aria-live="polite" className="flex flex-col gap-6">
      <div className="inline-flex items-center gap-3 text-muted-foreground">
        <Loader size={20} />
        <span>Loading assets, time series, activities and files...</span>
      </div>
      <div aria-hidden className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {TILES.map((tile) => (
          <Card key={tile}>
            <CardContent className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card aria-hidden>
        <CardContent className="flex flex-col gap-3">
          <Skeleton className="h-9 w-full" />
          {ROWS.map((row) => (
            <Skeleton key={row} className="h-6 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
