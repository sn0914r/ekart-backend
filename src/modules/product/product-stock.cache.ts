import { type Types } from "mongoose";
import { redisClient } from "#clients/redis.js";
import { logger } from "#utils/logger.js";
import { ProductRepository } from "./product.repository.js";
import { type ProductStockEntry } from "./product.types.js";

const STOCK_CACHE_TTL_SECONDS = 3600;

export class ProductStockCache {
  private static key(productId: string): string {
    return `product:stock:${productId}`;
  }

  /**
   * Saves new stock numbers into Redis for a list of `{ productId, stock }` items.
   */
  static async setMany(items: ProductStockEntry[]): Promise<void> {
    if (items.length === 0) return;

    try {
      const pipeline = redisClient.pipeline();
      for (const item of items) {
        /**
         * NOTE: Add a 1-hour expiry so old stock never stays forever if a Redis update fails.
         */
        pipeline.setex(
          this.key(item.productId),
          STOCK_CACHE_TTL_SECONDS,
          String(item.stock),
        );
      }
      await pipeline.exec();
    } catch (error) {
      logger.warn(
        `Redis stock write-through failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Removes one product's stock key from Redis when the product is deleted.
   */
  static async delete(productId: string): Promise<void> {
    try {
      await redisClient.del(this.key(productId));
    } catch (error) {
      logger.warn(
        `Redis stock delete failed for "${productId}": ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Takes a list of products and adds the latest stock from Redis or MongoDB.
   */
  static async attachLiveStock<
    T extends { _id: Types.ObjectId | string; stock?: number },
  >(products: T[]): Promise<T[]> {
    if (products.length === 0) return products;

    const ids = products.map((product) => product._id.toString());
    const stockMap = new Map<string, number>();
    const missingIds: string[] = [];

    try {
      const cachedValues = await redisClient.mget(
        ids.map((id) => this.key(id)),
      );
      ids.forEach((id, index) => {
        const raw = cachedValues[index];
        const parsed = raw !== null ? Number(raw) : NaN;
        if (raw !== null && !Number.isNaN(parsed)) {
          stockMap.set(id, parsed);
        } else {
          missingIds.push(id);
        }
      });
    } catch (error) {
      logger.warn(
        `Redis stock mget failed, falling back to MongoDB: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      missingIds.push(...ids);
    }

    if (missingIds.length > 0) {
      const dbStocks = await ProductRepository.findStocksByIds(missingIds);
      for (const entry of dbStocks) {
        stockMap.set(entry.productId, entry.stock);
      }
      await this.setMany(dbStocks);
    }

    return products.map((product) => {
      const liveStock = stockMap.get(product._id.toString());
      return liveStock !== undefined
        ? { ...product, stock: liveStock }
        : product;
    });
  }
}
