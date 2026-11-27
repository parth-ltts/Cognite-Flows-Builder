export type Truncated<T> = { items: T[]; hidden: number };

/** First `limit` items, plus how many were left out. Keeps huge lists from flooding the DOM. */
export function truncate<T>(items: T[], limit: number): Truncated<T> {
  if (items.length <= limit) return { items, hidden: 0 };
  return { items: items.slice(0, limit), hidden: items.length - limit };
}
