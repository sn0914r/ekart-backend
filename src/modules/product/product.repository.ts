import ProductModel, { type IProduct } from "#db/models/product.model.js";
import {
  PRODUCT_SORT_OPTIONS,
  STOCK_STATUS,
  VALID_PRODUCT_SORT_FIELDS,
  PRODUCT_ACTIVE_STATUS,
} from "#constants/index.js";
import { type Types } from "mongoose";
import { parsePagination } from "#utils/pagination.util.js";
import { parseSort } from "#utils/sort.util.js";
import {
  type ProductColorVariant,
  type ProductQueryOptions,
  type ProductStockEntry,
  type ProductWithId,
} from "./product.types.js";

const PRODUCT_SORT_PRESETS: Record<string, Record<string, 1 | -1>> = {
  [PRODUCT_SORT_OPTIONS.PRICE_ASC]: { price: 1, createdAt: -1 },
  [PRODUCT_SORT_OPTIONS.PRICE_DESC]: { price: -1, createdAt: -1 },
  [PRODUCT_SORT_OPTIONS.NEWEST]: { createdAt: -1 },
};

export class ProductRepository {
  /**
   * Builds MongoDB filter conditions from query options.
   */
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
    } else if (status && status in PRODUCT_ACTIVE_STATUS) {
      filters.isActive =
        PRODUCT_ACTIVE_STATUS[status as keyof typeof PRODUCT_ACTIVE_STATUS];
    }

    if (search && search.trim()) {
      const trimmed = search.trim();
      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filters.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { category: { $regex: escaped, $options: "i" } },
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

  static async findPaginatedProducts(
    query: ProductQueryOptions = {},
    {
      activeOnly = false,
      projection = null,
    }: { activeOnly?: boolean; projection?: any } = {},
  ): Promise<{
    products: ProductWithId[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter = ProductRepository.buildFilter(query, { activeOnly });
    const sort = parseSort(query.sort, VALID_PRODUCT_SORT_FIELDS, {
      presets: PRODUCT_SORT_PRESETS,
    });
    const { skip, limit, page } = parsePagination(query);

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

    return { products: products as ProductWithId[], total, page, limit };
  }

  static async findProductById(
    id: string | Types.ObjectId,
    projection: any = null,
  ): Promise<ProductWithId | null> {
    let query = ProductModel.findById(id);
    if (projection) {
      query = query.select(projection);
    }
    return (await query.lean()) as ProductWithId | null;
  }

  static async createProduct(
    productData: Partial<IProduct>,
  ): Promise<ProductWithId> {
    const product = await ProductModel.create(productData);
    return product.toObject() as ProductWithId;
  }

  static async updateProductById(
    id: string | Types.ObjectId,
    updates: Partial<IProduct>,
  ): Promise<ProductWithId | null> {
    return (await ProductModel.findOneAndUpdate(
      { _id: id },
      { $set: updates },
      { returnDocument: "after", runValidators: true },
    ).lean()) as ProductWithId | null;
  }

  static async deleteProductById(
    id: string | Types.ObjectId,
  ): Promise<ProductWithId | null> {
    return (await ProductModel.findOneAndDelete({
      _id: id,
    }).lean()) as ProductWithId | null;
  }

  static async findDistinctCategories(
    filter: Record<string, any> = { isActive: true },
  ): Promise<string[]> {
    return (await ProductModel.distinct("category", filter)) as string[];
  }

  /**
   * NOTE: Returns zero defaults if no matching active products exist.
   */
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
  ): Promise<ProductColorVariant[]> {
    return (await ProductModel.find(
      { name, isActive: true },
      {
        _id: 1,
        color: "$attributes.color",
      },
    ).lean()) as unknown as ProductColorVariant[];
  }

  static async findStocksByIds(
    productIds: string[],
  ): Promise<ProductStockEntry[]> {
    if (productIds.length === 0) return [];

    const docs = await ProductModel.find(
      { _id: { $in: productIds } },
      { stock: 1 },
    ).lean();

    return docs.map((doc) => ({
      productId: doc._id.toString(),
      stock: doc.stock ?? 0,
    }));
  }
}
