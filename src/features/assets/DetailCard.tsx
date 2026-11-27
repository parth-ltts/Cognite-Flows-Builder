import { Card, CardContent } from '@cognite/aura/components/card';
import type { ReactNode } from 'react';

/** The elevated surface of a detail screen. Its content sits directly on it, with no nested cards. */
export function DetailCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label}>
      <Card>
        <CardContent className="flex flex-col items-stretch gap-6">{children}</CardContent>
      </Card>
    </section>
  );
}
