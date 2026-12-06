import { type Types } from "mongoose";
import { AppError } from "#errors/AppError.js";
import { ERROR_CODES, USER_ROLES, type UserRole } from "#constants/index.js";
import { buildPaginationMeta } from "#utils/pagination.util.js";
import { UserRepository } from "./user.repository.js";
import { CartRepository } from "#modules/cart/cart.repository.js";
import { WishlistRepository } from "#modules/wishlist/wishlist.repository.js";
import { type IUser } from "#db/models/user.model.js";
import { type ICart } from "#db/models/cart.model.js";
import { type IWishlist } from "#db/models/wishlist.model.js";
import { UserMapper } from "./user.mapper.js";
import {
  type UserQueryOptions,
  type UserWithId,
  type AdminUserOverviewResult,
  type AdminUserItem,
  type UserAdminOverviewStats,
} from "./user.types.js";

export class UserAdminService {
  /**
   * Prevents admins from deactivating or demoting their own account.
   *
   * NOTE: An admin cannot lock themselves out or remove their own admin privileges.
   */
  private static validateSelfActionGuards(
    isSelf: boolean,
    updates: { role?: string; isActive?: boolean },
  ): void {
    if (!isSelf) return;

    if (updates.isActive === false) {
      throw new AppError(
        "You cannot deactivate your own admin account",
        400,
        ERROR_CODES.BAD_REQUEST_ERROR,
      );
    }

    if (updates.role && updates.role !== USER_ROLES.ADMIN) {
      throw new AppError(
        "You cannot change or demote your own admin role",
        400,
        ERROR_CODES.BAD_REQUEST_ERROR,
      );
    }
  }

  /**
   * Retrieves a paginated and filtered list of user accounts for staff review.
   */
  static async adminGetUsersList(query: UserQueryOptions): Promise<{
    users: AdminUserItem[];
    pagination: {
      limit: number;
      page: number;
      totalUsers: number;
      totalPages: number;
    };
  }> {
    const { users, total, page, limit } =
      await UserRepository.findPaginatedUsers(query);

    return {
      users: UserMapper.toAdminUserDTOs(users),
      pagination: buildPaginationMeta<{
        limit: number;
        page: number;
        totalUsers: number;
        totalPages: number;
      }>(page, limit, total, "totalUsers"),
    };
  }

  /**
   * Collects customer details, order history, and account stats for an admin view.
   */
  static async adminGetUserOverview(
    userId: string | Types.ObjectId,
  ): Promise<AdminUserOverviewResult> {
    const user = await UserRepository.findUserById(userId, "-password");

    if (!user || user.isDeleted) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const [totalOrders, totalSpent, recentOrdersDocs, cart, wishlist] =
      await Promise.all([
        UserRepository.countOrdersByUserId(userId),
        UserRepository.calculateTotalSpentByUserId(userId),
        UserRepository.findRecentOrdersByUserId(userId, 5),
        CartRepository.findCartByUserId(
          userId.toString(),
        ) as Promise<ICart | null>,
        WishlistRepository.findWishlistByUserId(
          userId.toString(),
        ) as Promise<IWishlist | null>,
      ]);

    const stats: UserAdminOverviewStats = {
      totalOrders: totalOrders || 0,
      totalSpent,
      cartItemsCount: cart?.items?.length || 0,
      wishlistItemsCount: wishlist?.items?.length || 0,
    };
    const recentOrders = UserMapper.toRecentOrderDTOs(recentOrdersDocs, {
      includeShipping: true,
    });

    return UserMapper.toAdminOverviewDTO(user, stats, recentOrders);
  }

  /**
   * Updates user role or active status and revokes active sessions when privileges change.
   */
  static async adminUpdateUser(
    targetUserId: string | Types.ObjectId,
    updates: { role?: UserRole | string; isActive?: boolean },
    currentAdminId: string | Types.ObjectId,
  ): Promise<UserWithId | null> {
    const targetUser = await UserRepository.findUserById(
      targetUserId,
      "-password",
    );

    if (!targetUser || targetUser.isDeleted) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const isSelf = targetUserId.toString() === currentAdminId.toString();
    UserAdminService.validateSelfActionGuards(isSelf, updates);

    const updateFields: Partial<IUser> = {};
    if (updates.role !== undefined)
      updateFields.role = updates.role as UserRole;
    if (updates.isActive !== undefined)
      updateFields.isActive = updates.isActive;

    const updatedUser = await UserRepository.updateUserStatusAndRoleById(
      targetUserId,
      updateFields,
    );

    const isDeactivated = updates.isActive === false;
    const isRoleChanged = updates.role && updates.role !== targetUser.role;

    if (isDeactivated || isRoleChanged) {
      await UserRepository.revokeAllSessionsByUserId(targetUserId);
    }

    return updatedUser as UserWithId | null;
  }
}
