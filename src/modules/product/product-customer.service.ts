import { type Types } from "mongoose";
import { redisClient } from "#clients/redis.js";
import {
  ERROR_CODES,
  PRODUCT_SORT_OPTIONS,
  STOCK_STATUS,
} from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { buildPaginationMeta } from "#utils/pagination.util.js";
import { logger } from "#utils/logger.js";
import { ProductRepository } from "./product.repository.js";
import { ProductStockCache } from "./product-stock.cache.js";
import {
  type ActiveProductsResult,
  type ProductColorVariant,
  type ProductFilterMeta,
  type ProductQueryOptions,
  type ProductWithId,
} from "./product.types.js";

export class ProductCustomerService {
  /**
   * Gets saved data from Redis.
   *
   * NOTE: Returns null if Redis fails so the app can read from MongoDB instead.
   */
  private static async getCache<T>(key: string): Promise<T | null> {
    try {
      const data = await redisClient.get(key);
      return data ? (JSON.parse(data) as T) : null;
    } catch (error) {
      logger.warn(
        `Redis get failed for key "${key}": ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  /**
   * Saves data in Redis with an expiry time in seconds.
   *
   * NOTE: Logs a warning if Redis fails so errors do not crash the user request.
   */
  private static async setCache(
    key: string,
    ttlSeconds: number,
    value: unknown,
  ): Promise<void> {
    try {
      await redisClient.setex(key, ttlSeconds, JSON.stringify(value));
    } catch (error) {
      logger.warn(
        `Redis setex failed for key "${key}": ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Creates a single cache name for product search filters.
   */
  private static buildQueryCacheKey(query: ProductQueryOptions): string {
    const sortedQuery = Object.keys(query)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        const val = (query as Record<string, unknown>)[key];
        if (val !== undefined && val !== "") {
          acc[key] = val;
        }
        return acc;
      }, {});

    return `products:${JSON.stringify(sortedQuery)}`;
  }

  /**
   * Gets active store products from cache and adds the latest stock.
   */
  static async getActiveProducts(
    query: ProductQueryOptions,
  ): Promise<ActiveProductsResult> {
    const key = this.buildQueryCacheKey(query);
    const cached = await this.getCache<ActiveProductsResult>(key);
    if (cached) {
      return {
        ...cached,
        products: await ProductStockCache.attachLiveStock(cached.products),
      };
    }

    const { products, total, page, limit } =
      await ProductRepository.findPaginatedProducts(query, {
        activeOnly: true,
      });

    const pagination = buildPaginationMeta(page, limit, total);
    const data: ActiveProductsResult = {
      page: pagination.page,
      totalPages: pagination.totalPages,
      totalItems: pagination.total,
      products,
    };

    await this.setCache(key, 3600, data);
    await ProductStockCache.setMany(
      products.map((product) => ({
        productId: product._id.toString(),
        stock: product.stock ?? 0,
      })),
    );
    return data;
  }

  /**
   * Gets single product details like photos, price, description, and sizes.
   */
  static async getActiveProductDetails(
    id: string | Types.ObjectId,
  ): Promise<ProductWithId> {
    const key = `product:${id}`;
    const cached = await this.getCache<ProductWithId>(key);
    if (cached) {
      const [withLiveStock] = await ProductStockCache.attachLiveStock([cached]);
      return withLiveStock;
    }

    const product = await ProductRepository.findProductById(id, {
      updatedAt: 0,
      createdAt: 0,
    });

    if (!product || !product.isActive) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    await this.setCache(key, 3600, product);
    await ProductStockCache.setMany([
      { productId: product._id.toString(), stock: product.stock ?? 0 },
    ]);
    return product;
  }

  /**
   * Gets other color options available for a product family.
   */
  static async getProductColors(name: string): Promise<ProductColorVariant[]> {
    const key = `product:colors:${name}`;
    const cached = await this.getCache<ProductColorVariant[]>(key);
    if (cached) {
      return cached;
    }

    const colors = await ProductRepository.findColorVariantsByProductName(name);
    await this.setCache(key, 3600, colors);
    return colors;
  }

  /**
   * Gets sidebar filter options like categories, sort order, and price sliders.
   */
  static async getProductMeta(): Promise<ProductFilterMeta> {
    const key = "products:meta";
    const cached = await this.getCache<ProductFilterMeta>(key);
    if (cached) {
      return cached;
    }

    const [categories, priceRange] = await Promise.all([
      ProductRepository.findDistinctCategories({ isActive: true }),
      ProductRepository.getPriceRange({ isActive: true }),
    ]);

    const categoryOptions = categories
      .filter(Boolean)
      .sort()
      .map((cat) => ({
        label: cat.charAt(0).toUpperCase() + cat.slice(1),
        value: cat,
      }));

    const sortOptions = [
      { label: "Newest", value: PRODUCT_SORT_OPTIONS.NEWEST },
      { label: "Price: Low to High", value: PRODUCT_SORT_OPTIONS.PRICE_ASC },
      { label: "Price: High to Low", value: PRODUCT_SORT_OPTIONS.PRICE_DESC },
    ];

    const stockStatuses = [
      { label: "In Stock", value: STOCK_STATUS.IN_STOCK },
      { label: "Low Stock", value: STOCK_STATUS.LOW_STOCK },
      { label: "Out of Stock", value: STOCK_STATUS.OUT_OF_STOCK },
    ];

    const productStatuses = [
      { label: "Active", value: "ACTIVE" },
      { label: "Inactive", value: "NOT_ACTIVE" },
    ];

    const data: ProductFilterMeta = {
      categories: categoryOptions,
      sortOptions,
      stockStatuses,
      productStatuses,
      priceRange,
    };

    await this.setCache(key, 3600, data);
    return data;
  }
}
