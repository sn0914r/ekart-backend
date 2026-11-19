import { AppError } from "#errors/AppError.js";
import { ERROR_CODES } from "#constants/index.js";
import { WishlistRepository } from "./wishlist.repository.js";
import { type Types } from "mongoose";

export interface FormattedWishlistItem {
  productId: Types.ObjectId | string;
  name?: string;
  price?: number;
  thumbnail: string | null;
}

export class WishlistService {
  private static formatWishlistItems(items: any[] = []): FormattedWishlistItem[] {
    return items
      .filter((item) => item.productId && typeof item.productId === "object")
      .map((item) => {
        const product = item.productId;

        return {
          productId: product._id,
          name: product.name,
          price: product.price,
          thumbnail: product.images?.[0] || null,
        };
      });
  }

  static async getUserWishlist(
    userId: string | Types.ObjectId,
  ): Promise<FormattedWishlistItem[]> {
    const wishlist =
      await WishlistRepository.findWishlistWithProductDetails(userId);
    if (!wishlist?.items) return [];

    return WishlistService.formatWishlistItems(wishlist.items);
  }

  static async addProductToWishlist(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<{ productId: string | Types.ObjectId }> {
    const isExists = await WishlistRepository.isProductInWishlist(
      userId,
      productId,
    );
    if (isExists) {
      throw new AppError(
        "Product already exists in the wishlist",
        409,
        ERROR_CODES.CONFLICT_ERROR,
      );
    }

    await WishlistRepository.addProduct(userId, productId);
    return { productId };
  }

  static async removeProductFromWishlist(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<void> {
    const isExists = await WishlistRepository.isProductInWishlist(
      userId,
      productId,
    );
    if (!isExists) {
      throw new AppError(
        "Product not found in wishlist",
        404,
        ERROR_CODES.NOT_FOUND_ERROR,
      );
    }

    await WishlistRepository.removeProduct(userId, productId);
  }

  static async clearUserWishlist(
    userId: string | Types.ObjectId,
  ): Promise<void> {
    const wishlist = await WishlistRepository.findWishlistByUserId(userId);
    if (!wishlist) {
      throw new AppError(
        "Wishlist not found",
        404,
        ERROR_CODES.NOT_FOUND_ERROR,
      );
    }

    await WishlistRepository.clearWishlistByUserId(userId);
  }
}

