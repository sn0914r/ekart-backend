export const PRODUCT_CATEGORIES = {
  TOPWEAR: "topwear",
  BOTTOMWEAR: "bottomwear",
  FOOTWEAR: "footwear",
} as const;

export type ProductCategory =
  (typeof PRODUCT_CATEGORIES)[keyof typeof PRODUCT_CATEGORIES];

export const STOCK_STATUS = {
  IN_STOCK: "IN_STOCK",
  LOW_STOCK: "LOW_STOCK",
  OUT_OF_STOCK: "OUT_OF_STOCK",
} as const;

export type StockStatus = (typeof STOCK_STATUS)[keyof typeof STOCK_STATUS];

export const PRODUCT_SORT_OPTIONS = {
  PRICE_ASC: "price_asc",
  PRICE_DESC: "price_desc",
  NEWEST: "newest",
} as const;

export type ProductSortOption =
  (typeof PRODUCT_SORT_OPTIONS)[keyof typeof PRODUCT_SORT_OPTIONS];

export const PRODUCT_ACTIVE_STATUS = {
  ACTIVE: true,
  NOT_ACTIVE: false,
} as const;

export const VALID_PRODUCT_SORT_FIELDS = [
  "name",
  "-name",
  "price",
  "-price",
  "stock",
  "-stock",
  "createdAt",
  "-createdAt",
  "category",
  "-category",
] as const;
