import { Alert, AlertDescription } from '@cognite/aura/components/alert';

import { MAX_RELATED } from '@/cdf/RelatedService';

/** Shown when a selected item has more related items than are read. Nothing when everything is shown. */
export function TruncationNote({ truncated }: { truncated: boolean }) {
  if (!truncated) return null;
  return (
    <Alert variant="info">
      <AlertDescription>{`Some related items are not shown: each list holds at most ${MAX_RELATED}.`}</AlertDescription>
    </Alert>
  );
}
