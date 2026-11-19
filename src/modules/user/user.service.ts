import { AppError } from "#errors/AppError.js";
import { ERROR_CODES, USER_ROLES } from "#constants/index.js";
import { UserRepository, type UserQueryOptions } from "./user.repository.js";
import { CartRepository } from "#modules/cart/cart.repository.js";
import { WishlistRepository } from "#modules/wishlist/wishlist.repository.js";
import { type IUser } from "#db/models/user.model.js";
import { type IOrder } from "#db/models/order.model.js";
import { type ICart } from "#db/models/cart.model.js";
import { type IWishlist } from "#db/models/wishlist.model.js";
import { type Types } from "mongoose";

export interface FormattedUserProfile {
  id: Types.ObjectId | string;
  name?: string;
  email: string;
  phone: string | null;
  createdAt?: Date;
  role?: string;
}

export interface FormattedRecentOrder {
  id: Types.ObjectId | string;
  _id: Types.ObjectId | string;
  orderId?: string;
  subTotal?: number;
  orderStatus: string;
  paymentStatus: string;
  itemsCount: number;
  createdAt?: Date;
  shippingStatus?: string;
}

export class UserService {
  private static formatUserProfile(
    user: IUser & { _id: Types.ObjectId },
  ): FormattedUserProfile {
    const data: FormattedUserProfile = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || null,
      createdAt: user.createdAt,
    };

    if (user.role && user.role !== "user") {
      data.role = user.role;
    }

    return data;
  }

  private static formatRecentOrders(
    orders: Array<IOrder & { _id: Types.ObjectId }> = [],
    { includeShipping = false } = {},
  ): FormattedRecentOrder[] {
    return orders.map((order) => {
      const formatted: FormattedRecentOrder = {
        id: order._id,
        _id: order._id,
        orderId: order.orderId,
        subTotal: order.subTotal,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        itemsCount: order.orderSnapshot?.length || 0,
        createdAt: order.createdAt,
      };

      if (includeShipping && order.shippingStatus) {
        formatted.shippingStatus = order.shippingStatus;
      }

      return formatted;
    });
  }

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

  static async getMyProfile(userId: string | Types.ObjectId): Promise<{
    user: FormattedUserProfile;
    stats: {
      totalOrders: number;
      cartItemsCount: number;
      wishlistItemsCount: number;
    };
    recentOrders: FormattedRecentOrder[];
  }> {
    const [user, totalOrders, recentOrdersDocs, cart, wishlist] =
      await Promise.all([
        UserRepository.findUserById(userId, "-password -updatedAt"),
        UserRepository.countOrdersByUserId(userId),
        UserRepository.findRecentOrdersByUserId(userId, 5),
        CartRepository.findCartByUserId(userId.toString()) as Promise<ICart | null>,
        WishlistRepository.findWishlistByUserId(userId.toString()) as Promise<IWishlist | null>,
      ]);

    if (!user || user.isDeleted) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    return {
      user: UserService.formatUserProfile(user),
      stats: {
        totalOrders: totalOrders || 0,
        cartItemsCount: cart?.items?.length || 0,
        wishlistItemsCount: wishlist?.items?.length || 0,
      },
      recentOrders: UserService.formatRecentOrders(recentOrdersDocs),
    };
  }

  static async updateMyProfile(
    userId: string | Types.ObjectId,
    updates: { name?: string; phone?: string } = {},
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

    return UserService.formatUserProfile(updatedUser);
  }

  static async adminGetUsersList(query: UserQueryOptions): Promise<{
    users: any[];
    pagination: {
      limit: number;
      page: number;
      totalUsers: number;
      totalPages: number;
    };
  }> {
    const { users, total, page, limit } =
      await UserRepository.findPaginatedUsers(query);

    const formattedUsers = users.map((user) => ({
      ...user,
      id: user._id,
      isActive: user.isActive !== undefined ? user.isActive : true,
      isDeleted: user.isDeleted !== undefined ? user.isDeleted : false,
      deletedAt: user.deletedAt !== undefined ? user.deletedAt : null,
    }));

    return {
      users: formattedUsers,
      pagination: {
        limit,
        page,
        totalUsers: total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  static async adminGetUserOverview(userId: string | Types.ObjectId): Promise<{
    user: any;
    stats: {
      totalOrders: number;
      totalSpent: number;
      cartItemsCount: number;
      wishlistItemsCount: number;
    };
    recentOrders: FormattedRecentOrder[];
  }> {
    const user = await UserRepository.findUserById(userId, "-password");

    if (!user || user.isDeleted) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const [totalOrders, totalSpent, recentOrdersDocs, cart, wishlist] =
      await Promise.all([
        UserRepository.countOrdersByUserId(userId),
        UserRepository.calculateTotalSpentByUserId(userId),
        UserRepository.findRecentOrdersByUserId(userId, 5),
        CartRepository.findCartByUserId(userId.toString()) as Promise<ICart | null>,
        WishlistRepository.findWishlistByUserId(userId.toString()) as Promise<IWishlist | null>,
      ]);

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || null,
        role: user.role,
        isActive: user.isActive !== false,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      stats: {
        totalOrders: totalOrders || 0,
        totalSpent,
        cartItemsCount: cart?.items?.length || 0,
        wishlistItemsCount: wishlist?.items?.length || 0,
      },
      recentOrders: UserService.formatRecentOrders(recentOrdersDocs, {
        includeShipping: true,
      }),
    };
  }

  static async adminUpdateUser(
    targetUserId: string | Types.ObjectId,
    updates: { role?: string; isActive?: boolean },
    currentAdminId: string | Types.ObjectId,
  ): Promise<any> {
    const targetUser = await UserRepository.findUserById(
      targetUserId,
      "-password",
    );

    if (!targetUser || targetUser.isDeleted) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const isSelf = targetUserId.toString() === currentAdminId.toString();
    UserService.validateSelfActionGuards(isSelf, updates);

    const updateFields: Partial<IUser> = {};
    if (updates.role !== undefined) updateFields.role = updates.role as any;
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

    return updatedUser;
  }
}
