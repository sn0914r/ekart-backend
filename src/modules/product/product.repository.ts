import ProductModel, { type IProduct } from "#db/models/product.model.js";
import {
  PRODUCT_SORT_OPTIONS,
  STOCK_STATUS,
  VALID_PRODUCT_SORT_FIELDS,
  PRODUCT_ACTIVE_STATUS,
} from "#constants/index.js";
import { type Types } from "mongoose";

export interface ProductQueryOptions {
  page?: string | number;
  limit?: string | number;
  minPrice?: string | number;
  maxPrice?: string | number;
  search?: string;
  category?: string;
  status?: string;
  stockStatus?: string;
  sort?: string;
}

export class ProductRepository {
  private static buildPagination(query: ProductQueryOptions = {}): {
    page: number;
    limit: number;
    skip: number;
  } {
    const { page = 1, limit = 10 } = query;

    let pageNum = parseInt(String(page), 10);
    let limitNum = parseInt(String(limit), 10);

    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    if (isNaN(limitNum) || limitNum < 1) limitNum = 10;

    limitNum = Math.min(limitNum, 50);
    const skip = (pageNum - 1) * limitNum;

    return { page: pageNum, limit: limitNum, skip };
  }

  private static buildFilter(
    query: ProductQueryOptions = {},
    { activeOnly = false } = {},
  ): Record<string, any> {
    const {
      minPrice = null,
      maxPrice = null,
      search = null,
      category = null,
      status = null,
      stockStatus = null,
    } = query;

    const filters: Record<string, any> = {};

    if (activeOnly) {
      filters.isActive = true;
    } else if (
      status &&
      Object.keys(PRODUCT_ACTIVE_STATUS).includes(status as any)
    ) {
      filters.isActive =
        PRODUCT_ACTIVE_STATUS[status as keyof typeof PRODUCT_ACTIVE_STATUS];
    }

    if (search && search.trim()) {
      const trimmed = search.trim();
      filters.$or = [
        { name: { $regex: trimmed, $options: "i" } },
        { category: { $regex: trimmed, $options: "i" } },
      ];
    }

    if (category) {
      filters.category = category;
    }

    if (stockStatus && Object.keys(STOCK_STATUS).includes(stockStatus as any)) {
      if (stockStatus === STOCK_STATUS.IN_STOCK) {
        filters.stock = { $gt: 10 };
      } else if (stockStatus === STOCK_STATUS.LOW_STOCK) {
        filters.stock = { $gt: 0, $lte: 10 };
      } else if (stockStatus === STOCK_STATUS.OUT_OF_STOCK) {
        filters.stock = 0;
      }
    }

    if (minPrice !== null || maxPrice !== null) {
      filters.price = {};
      if (minPrice !== null) filters.price.$gte = Number(minPrice);
      if (maxPrice !== null) filters.price.$lte = Number(maxPrice);
    }

    return filters;
  }

  private static buildSort(
    query: ProductQueryOptions = {},
  ): Record<string, 1 | -1> {
    const { sort = null } = query;
    const sortOptions: Record<string, 1 | -1> = {};

    if (!sort) {
      return { createdAt: -1 };
    }

    if (sort === PRODUCT_SORT_OPTIONS.PRICE_ASC)
      return { price: 1, createdAt: -1 };
    if (sort === PRODUCT_SORT_OPTIONS.PRICE_DESC)
      return { price: -1, createdAt: -1 };
    if (sort === PRODUCT_SORT_OPTIONS.NEWEST) return { createdAt: -1 };

    const sortedFields = sort.split(",");
    const filteredSortFields = sortedFields.filter((e) =>
      VALID_PRODUCT_SORT_FIELDS.includes(e.trim() as any),
    );

    filteredSortFields.forEach((field) => {
      const cleanField = field.trim();
      const isDesc = cleanField.startsWith("-") ? -1 : 1;
      const fieldName = isDesc === -1 ? cleanField.slice(1) : cleanField;

      sortOptions[fieldName] = isDesc;
    });

    if (!sortOptions.createdAt) {
      sortOptions.createdAt = -1;
    }

    return sortOptions;
  }

  static async findPaginatedProducts(
    query: ProductQueryOptions = {},
    {
      activeOnly = false,
      projection = null,
    }: { activeOnly?: boolean; projection?: any } = {},
  ): Promise<{
    products: any[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter = ProductRepository.buildFilter(query, { activeOnly });
    const sort = ProductRepository.buildSort(query);
    const { skip, limit, page } = ProductRepository.buildPagination(query);

    const defaultProjection = activeOnly
      ? {
          name: 1,
          price: 1,
          stock: 1,
          images: { $slice: 1 },
          category: 1,
          attributes: 1,
        }
      : {
          name: 1,
          price: 1,
          stock: 1,
          images: { $slice: 1 },
          category: 1,
          isActive: 1,
          description: 1,
          attributes: 1,
        };

    const finalProjection = projection || defaultProjection;

    const [products, total] = await Promise.all([
      ProductModel.find(filter, finalProjection)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    return { products, total, page, limit };
  }

  static async findProductById(
    id: string | Types.ObjectId,
    projection: any = null,
  ): Promise<(IProduct & { _id: Types.ObjectId }) | null> {
    let query = ProductModel.findById(id);
    if (projection) {
      query = query.select(projection);
    }
    return (await query.lean()) as any;
  }

  static async createProduct(
    productData: Partial<IProduct>,
  ): Promise<IProduct & { _id: Types.ObjectId }> {
    const product = await ProductModel.create(productData);
    return product.toObject() as any;
  }

  static async updateProductById(
    id: string | Types.ObjectId,
    updates: Partial<IProduct>,
  ): Promise<(IProduct & { _id: Types.ObjectId }) | null> {
    return (await ProductModel.findOneAndUpdate(
      { _id: id },
      { $set: updates },
      { returnDocument: "after", runValidators: true },
    ).lean()) as any;
  }

  static async deleteProductById(
    id: string | Types.ObjectId,
  ): Promise<(IProduct & { _id: Types.ObjectId }) | null> {
    return (await ProductModel.findOneAndDelete({ _id: id }).lean()) as any;
  }

  static async findDistinctCategories(
    filter: Record<string, any> = { isActive: true },
  ): Promise<string[]> {
    return (await ProductModel.distinct("category", filter)) as string[];
  }

  static async getPriceRange(
    filter: Record<string, any> = { isActive: true },
  ): Promise<{ min: number; max: number }> {
    const result = await ProductModel.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          minPrice: { $min: "$price" },
          maxPrice: { $max: "$price" },
        },
      },
    ]);

    return {
      min: result[0]?.minPrice ?? 0,
      max: result[0]?.maxPrice ?? 0,
    };
  }

  static async findColorVariantsByProductName(
    name: string,
  ): Promise<Array<{ _id: Types.ObjectId | string; color: string }>> {
    return (await ProductModel.find(
      { name, isActive: true },
      {
        _id: 1,
        color: "$attributes.color",
      },
    ).lean()) as any;
  }
}
