/** Rows on one page of an attempt history (P13.6). */
export const HISTORY_PAGE_SIZE = 20;

/** `?page=` as a whole number from 1; anything else is the first page. */
export function pageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw !== undefined && /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1;
}

export type Paged<T> = { rows: T[]; page: number; pages: number };

/** One page of a list. A page past the end is the last one, so an old link still shows rows. */
export async function readPage<T>(
  page: number,
  size: number,
  count: () => Promise<number>,
  read: (range: { limit: number; offset: number }) => Promise<T[]>,
): Promise<Paged<T>> {
  const pages = Math.max(1, Math.ceil((await count()) / size));
  const shown = Math.min(Math.max(1, page), pages);
  return { rows: await read({ limit: size, offset: (shown - 1) * size }), page: shown, pages };
}
