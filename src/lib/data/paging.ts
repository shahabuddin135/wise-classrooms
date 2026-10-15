/**
 * Server-side pagination for content lists.
 *
 * The old page loaded every announcement, resource and video in the portal and
 * hid the overflow in the browser ("Show more"). That grows without bound: a
 * term of recordings meant every visit downloaded all of them. Lists now fetch
 * one page from the database with an exact total, and page links are plain
 * URLs, so they work without JavaScript and can be shared or bookmarked.
 */

export const DEFAULT_PAGE_SIZE = 20;

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

/** Parse a `?page=` value into a safe 1-based page number. */
export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number.parseInt(raw ?? "1", 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 10_000) : 1;
}

/** Inclusive row range for PostgREST's `.range(from, to)`. */
export function pageRange(page: number, pageSize = DEFAULT_PAGE_SIZE): [number, number] {
  const from = (page - 1) * pageSize;
  return [from, from + pageSize - 1];
}

export function paged<T>(items: T[], total: number | null, page: number, pageSize = DEFAULT_PAGE_SIZE): Paged<T> {
  const safeTotal = total ?? items.length;
  return {
    items,
    total: safeTotal,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(safeTotal / pageSize)),
  };
}
