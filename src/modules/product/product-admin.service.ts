import { type Types } from "mongoose";
import { redisClient } from "#clients/redis.js";
import { ERROR_CODES } from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { CloudinaryProvider } from "#providers/cloudinary.provider.js";
import { buildPaginationMeta } from "#utils/pagination.util.js";
import { logger } from "#utils/logger.js";
import { ProductRepository } from "./product.repository.js";
import {
  type CreateProductInput,
  type ProductQueryOptions,
  type ProductWithId,
} from "./product.types.js";
import { type IProduct } from "#db/models/product.model.js";

export class ProductAdminService {
  /**
   * Clears cached product listings, details, and color variants from Redis.
   */
  private static async invalidateProductCaches(
    productId?: string,
    ...productNames: (string | undefined)[]
  ): Promise<void> {
    try {
      const keys = await redisClient.keys("products:*");
      const keysToDelete = [...keys];

      if (productId) {
        keysToDelete.push(`product:${productId}`);
      }

      for (const name of productNames) {
        if (name) {
          keysToDelete.push(`product:colors:${name}`);
        }
      }

      if (keysToDelete.length > 0) {
        await redisClient.del(keysToDelete);
      }
    } catch (error) {
      logger.warn(
        `Failed to invalidate product Redis caches: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Returns paginated products including inactive items so admins can review catalog inventory.
   */
  static async adminGetProductsList(query: ProductQueryOptions): Promise<{
    products: any[];
    pagination: {
      limit: number;
      page: number;
      totalProducts: number;
      totalPages: number;
    };
  }> {
    const { products, total, page, limit } =
      await ProductRepository.findPaginatedProducts(query, {
        activeOnly: false,
      });

    return {
      products,
      pagination: buildPaginationMeta<{
        limit: number;
        page: number;
        totalProducts: number;
        totalPages: number;
      }>(page, limit, total, "totalProducts"),
    };
  }

  /**
   * Gets raw product details by ID so administrators can edit them.
   */
  static async adminGetProductById(
    id: string | Types.ObjectId,
  ): Promise<ProductWithId> {
    const product = await ProductRepository.findProductById(id);
    if (!product) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }
    return product;
  }

  /**
   * Uploads product photos, saves the item to the database, and clears old catalog caches.
   */
  static async adminAddProduct(
    input: CreateProductInput,
  ): Promise<ProductWithId> {
    const { files, ...productData } = input;
    const images = await CloudinaryProvider.uploadImages(files || []);

    const product = await ProductRepository.createProduct({
      ...productData,
      images,
    });

    await ProductAdminService.invalidateProductCaches(
      product._id.toString(),
      product.name,
    );
    return product;
  }

  /**
   * Updates product fields and clears affected caches so storefront customers see new changes.
   */
  static async adminUpdateProduct(
    id: string | Types.ObjectId,
    updates: Partial<IProduct>,
  ): Promise<ProductWithId> {
    const oldProduct = await ProductRepository.findProductById(id);
    if (!oldProduct) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const updatedProduct = await ProductRepository.updateProductById(
      id,
      updates,
    );

    if (!updatedProduct) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    /**
     * NOTE: If the product name changes, purge both the old
     * and new color variant keys so storefront lookups stay accurate.
     */
    await ProductAdminService.invalidateProductCaches(
      id.toString(),
      oldProduct.name,
      updates.name && updates.name !== oldProduct.name
        ? updates.name
        : undefined,
    );

    return updatedProduct;
  }

  /**
   * Removes a product from the database and clears its cached views.
   */
  static async adminDeleteProduct(
    id: string | Types.ObjectId,
  ): Promise<ProductWithId> {
    const deletedProduct = await ProductRepository.deleteProductById(id);
    if (!deletedProduct) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    await ProductAdminService.invalidateProductCaches(
      id.toString(),
      deletedProduct.name,
    );
    return deletedProduct;
  }
}
