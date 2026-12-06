import { type Types } from "mongoose";
import { AppError } from "#errors/AppError.js";
import { ERROR_CODES } from "#constants/index.js";
import { UserRepository } from "./user.repository.js";
import { CartRepository } from "#modules/cart/cart.repository.js";
import { WishlistRepository } from "#modules/wishlist/wishlist.repository.js";
import { type IUser } from "#db/models/user.model.js";
import { type ICart } from "#db/models/cart.model.js";
import { type IWishlist } from "#db/models/wishlist.model.js";
import { UserMapper } from "./user.mapper.js";
import {
  type FormattedUserProfile,
  type UpdateProfileInput,
  type UserProfileOverviewResult,
} from "./user.types.js";

/**
 * Customer personal account management for viewing and editing profile details.
 */
export class UserCustomerService {
  /**
   * Fetches the customer profile along with order counts, cart, and wishlist stats.
   */
  static async getMyProfile(
    userId: string | Types.ObjectId,
  ): Promise<UserProfileOverviewResult> {
    const [user, totalOrders, recentOrdersDocs, cart, wishlist] =
      await Promise.all([
        UserRepository.findUserById(userId, "-password -updatedAt"),
        UserRepository.countOrdersByUserId(userId),
        UserRepository.findRecentOrdersByUserId(userId, 5),
        CartRepository.findCartByUserId(
          userId.toString(),
        ) as Promise<ICart | null>,
        WishlistRepository.findWishlistByUserId(
          userId.toString(),
        ) as Promise<IWishlist | null>,
      ]);

    if (!user || user.isDeleted) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    return {
      user: UserMapper.toProfileDTO(user),
      stats: {
        totalOrders: totalOrders || 0,
        cartItemsCount: cart?.items?.length || 0,
        wishlistItemsCount: wishlist?.items?.length || 0,
      },
      recentOrders: UserMapper.toRecentOrderDTOs(recentOrdersDocs),
    };
  }

  /**
   * Updates customer-editable personal details like name and phone number.
   */
  static async updateMyProfile(
    userId: string | Types.ObjectId,
    updates: UpdateProfileInput = {},
  ): Promise<FormattedUserProfile> {
    const allowedUpdates: Partial<IUser> = {};

    if (updates.name !== undefined) {
      allowedUpdates.name = updates.name.trim();
    }

    if (updates.phone !== undefined) {
      allowedUpdates.phone = updates.phone.trim();
    }

    const updatedUser = await UserRepository.updateUserProfileById(
      userId,
      allowedUpdates,
    );

    if (!updatedUser) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    return UserMapper.toProfileDTO(updatedUser);
  }
}
