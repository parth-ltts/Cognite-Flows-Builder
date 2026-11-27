import { Card, CardContent } from '@cognite/aura/components/card';

import { formatCount } from '@/lib/format';

/** A headline number: label first, value large. Render inside a `ul`. */
export function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <li>
      <Card className="h-full">
        <CardContent className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="text-3xl font-semibold">{formatCount(value)}</span>
        </CardContent>
      </Card>
    </li>
  );
}
