import type { ReactNode } from 'react';

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
  /** Right-align numbers so digits line up. */
  align?: 'right';
};

type DataTableProps<T> = {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  getKey: (row: T) => string;
  emptyMessage: string;
  /** Extra classes for a row, e.g. to mark the selected one. */
  getRowClassName?: (row: T) => string | undefined;
};

const alignClass = (column: { align?: 'right' }) => (column.align === 'right' ? 'text-right' : '');
const join = (...classes: Array<string | undefined>) => classes.filter(Boolean).join(' ');

/** Plain semantic table (Aura has no table primitive), styled with Aura semantic tokens only. */
export function DataTable<T>({ caption, columns, rows, getKey, emptyMessage, getRowClassName }: DataTableProps<T>) {
  if (rows.length === 0) {
    return <p className="py-4 text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-muted-foreground">
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={join(
                  'sticky top-0 border-b border-default bg-card-background px-3 py-2 font-medium',
                  alignClass(column)
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={getKey(row)}
              className={join('border-b border-default hover:bg-muted-background-hover', getRowClassName?.(row))}
            >
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={join('px-3 py-2 align-top', column.align === 'right' ? 'text-right tabular-nums' : '')}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
