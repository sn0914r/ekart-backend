import { type Types } from "mongoose";
import { type IProduct } from "#db/models/product.model.js";
import { type ProductCategory } from "#constants/index.js";
import { type PaginationInput } from "#utils/pagination.util.js";

export type ProductWithId = IProduct & { _id: Types.ObjectId };

export interface CreateProductInput {
  name: string;
  price: number;
  stock: number;
  description: string;
  category: ProductCategory;
  attributes: { color: string; size: string[] };
  isActive?: boolean;
  files?: Express.Multer.File[];
}

export interface ProductQueryOptions extends PaginationInput {
  minPrice?: string | number;
  maxPrice?: string | number;
  search?: string;
  category?: string;
  status?: string;
  stockStatus?: string;
  sort?: string;
}

export interface ActiveProductsResult {
  page: number;
  totalPages: number;
  totalItems: number;
  products: any[];
}

export interface FilterOption<T = string> {
  label: string;
  value: T;
}

export interface ProductFilterMeta {
  categories: FilterOption[];
  sortOptions: FilterOption[];
  stockStatuses: FilterOption[];
  productStatuses: FilterOption[];
  priceRange: { min: number; max: number };
}

export interface ProductColorVariant {
  _id: Types.ObjectId | string;
  color: string;
}

export interface ProductStockEntry {
  productId: string;
  stock: number;
}
