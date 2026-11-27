import { Separator } from '@cognite/aura/components/separator';
import type { ReactNode } from 'react';

/** A titled block of a detail screen, e.g. "Assets (3)", set off by a hairline. */
export function DetailSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <Separator />
      <h3 className="text-lg font-medium">{`${title} (${count})`}</h3>
      {children}
    </section>
  );
}
