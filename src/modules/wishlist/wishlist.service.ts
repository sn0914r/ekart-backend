import { type Types } from "mongoose";
import { AppError } from "#errors/AppError.js";
import { ERROR_CODES } from "#constants/index.js";
import { WishlistRepository } from "./wishlist.repository.js";
import { WishlistMapper } from "./wishlist.mapper.js";
import { type FormattedWishlistItem } from "./wishlist.types.js";

export class WishlistService {
  static async getUserWishlist(
    userId: string | Types.ObjectId,
  ): Promise<FormattedWishlistItem[]> {
    const wishlist =
      await WishlistRepository.findWishlistWithProductDetails(userId);
    if (!wishlist?.items) return [];

    return WishlistMapper.toWishlistItemDTOs(wishlist.items);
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
    await WishlistRepository.removeProduct(userId, productId);
  }

  static async clearUserWishlist(
    userId: string | Types.ObjectId,
  ): Promise<void> {
    await WishlistRepository.clearWishlistByUserId(userId);
  }
}
