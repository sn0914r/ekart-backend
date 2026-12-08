export interface PaginationInput {
  page?: string | number;
  limit?: string | number;
}

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalPages: number;
  total: number;
  [key: string]: number;
}

export interface PaginationOptions {
  defaultLimit?: number;
  maxLimit?: number;
}

/**
 * Gets page and limit numbers safely.
 *
 * NOTE: Max limit is 50 so the database stays fast.
 */
export function parsePagination(
  query: PaginationInput = {},
  options: PaginationOptions = {},
): ParsedPagination {
  const { defaultLimit = 10, maxLimit = 50 } = options;
  const { page = 1, limit = defaultLimit } = query;

  let pageNum = typeof page === "string" ? parseInt(page, 10) : Number(page);
  let limitNum =
    typeof limit === "string" ? parseInt(limit, 10) : Number(limit);

  if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
  if (isNaN(limitNum) || limitNum < 1) limitNum = defaultLimit;

  limitNum = Math.min(limitNum, maxLimit);
  const skip = (pageNum - 1) * limitNum;

  return { page: pageNum, limit: limitNum, skip };
}

/**
 * Counts total pages and items to send back in the response.
 */
export function buildPaginationMeta<T = PaginationMeta>(
  page: number,
  limit: number,
  total: number,
  totalKey?: string,
): T {
  const meta: Record<string, number> = {
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
    total,
  };

  if (totalKey && totalKey !== "total") {
    meta[totalKey] = total;
  }

  return meta as unknown as T;
}
