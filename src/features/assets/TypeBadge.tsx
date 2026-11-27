import { Badge } from '@cognite/aura/components/badge';

import type { CdfTimeSeries } from '@/cdf/types';
import { formatText } from '@/lib/format';

/** The value type of a time series. A neutral badge: the type is a label, not a status. */
export function TypeBadge({ type }: { type: CdfTimeSeries['valueType'] }) {
  return type ? <Badge variant="mountain">{type}</Badge> : <>{formatText(null)}</>;
}
