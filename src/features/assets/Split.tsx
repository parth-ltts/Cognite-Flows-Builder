import type { ReactNode } from 'react';

export function Split({ list, detail }: { list: ReactNode; detail: ReactNode }) {
  return (
    <div className="grid items-start gap-6 pt-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {list}
      {detail}
    </div>
  );
}
