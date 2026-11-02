const PAGE_SIZE = 1000;
const MAX_PAGES = 50;

/**
 * PostgREST returns at most 1000 rows per request. Reads every page of a
 * query so aggregates don't silently stop at 1000 rows.
 */
export async function fetchAllPages<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];

  for (let index = 0; index < MAX_PAGES; index += 1) {
    const from = index * PAGE_SIZE;
    const { data, error } = await page(from, from + PAGE_SIZE - 1);

    if (error) throw new Error(error.message);

    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE_SIZE) break;
  }

  return rows;
}

/**
 * Convenience for "read every row of this query". `build` must return a fresh
 * query (select + filters + the order you want). A final order on a unique
 * column is added so pages never skip or repeat rows.
 */
export async function selectAll<T>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  build: () => any,
  tieBreaker = "id",
): Promise<T[]> {
  return fetchAllPages<T>((from, to) =>
    build().order(tieBreaker, { ascending: true }).range(from, to),
  );
}
