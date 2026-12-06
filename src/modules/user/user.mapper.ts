import { type Types } from "mongoose";
import { type IUser } from "#db/models/user.model.js";
import { type IOrder } from "#db/models/order.model.js";
import {
  type FormattedUserProfile,
  type FormattedRecentOrder,
  type UserAdminOverviewStats,
  type AdminUserOverviewResult,
  type AdminUserItem,
} from "./user.types.js";

export class UserMapper {
  /**
   * Formats a user record into a safe customer profile object.
   *
   * NOTE: Leaves out default 'user' roles to keep client payloads simple.
   */
  static toProfileDTO(
    user: IUser & { _id: Types.ObjectId | string },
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

  /**
   * Formats order summaries for customer profiles and admin dashboards.
   *
   * NOTE: Counts items inside the order snapshot so the client doesn't need to loop over items.
   */
  static toRecentOrderDTOs(
    orders: Array<IOrder & { _id: Types.ObjectId | string }> = [],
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

  /**
   * Normalizes user records for the admin user table.
   *
   * NOTE: Ensures active and deleted flags have default booleans so the table UI renders reliably.
   */
  static toAdminUserDTOs(
    users: Array<IUser & { _id: Types.ObjectId | string }> = [],
  ): AdminUserItem[] {
    return users.map((user) => ({
      ...user,
      id: user._id,
      isActive: user.isActive !== undefined ? user.isActive : true,
      isDeleted: user.isDeleted !== undefined ? user.isDeleted : false,
      deletedAt: user.deletedAt !== undefined ? user.deletedAt : null,
    }));
  }

  /**
   * Combines user profile details, shopping stats, and recent orders into a single admin view.
   */
  static toAdminOverviewDTO(
    user: IUser & { _id: Types.ObjectId | string },
    stats: UserAdminOverviewStats,
    recentOrders: FormattedRecentOrder[],
  ): AdminUserOverviewResult {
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
      stats,
      recentOrders,
    };
  }
}
