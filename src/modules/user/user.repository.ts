import UserModel, { type IUser } from "#db/models/user.model.js";
import RefreshTokenModel from "#db/models/refreshTokens.model.js";
import OrderModel, { type IOrder } from "#db/models/order.model.js";
import {
  PAYMENT_STATUS,
  USER_ROLES,
  VALID_USER_SORT_FIELDS,
} from "#constants/index.js";
import { type Types } from "mongoose";
import { parsePagination } from "#utils/pagination.util.js";
import { parseSort } from "#utils/sort.util.js";
import { type UserQueryOptions, type UserWithId } from "./user.types.js";

export class UserRepository {
  /**
   * Builds MongoDB filter conditions from user search and role parameters.
   *
   * NOTE: Escapes regex characters so searches with email plus-tags
   * or phone symbols do not crash MongoDB queries.
   */
  private static buildFilter(
    query: UserQueryOptions = {},
  ): Record<string, any> {
    const { search = null, role = null, isActive = null } = query;

    const filters: Record<string, any> = {
      isDeleted: { $ne: true },
    };

    if (search && search.trim()) {
      const trimmed = search.trim();
      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filters.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
        { phone: { $regex: escaped, $options: "i" } },
      ];
    }

    if (role && Object.values(USER_ROLES).includes(role as any)) {
      filters.role = role;
    }

    if (isActive !== null && isActive !== undefined) {
      if (isActive === "true" || isActive === true) {
        filters.isActive = true;
      } else if (isActive === "false" || isActive === false) {
        filters.isActive = false;
      }
    }

    return filters;
  }

  static async findUserById(
    userId: string | Types.ObjectId,
    selectFields = "-password -updatedAt",
  ): Promise<UserWithId | null> {
    return (await UserModel.findById(userId)
      .select(selectFields)
      .lean()) as UserWithId | null;
  }

  static async updateUserProfileById(
    userId: string | Types.ObjectId,
    updates: Partial<IUser>,
  ): Promise<UserWithId | null> {
    return (await UserModel.findOneAndUpdate(
      { _id: userId, isDeleted: { $ne: true } },
      { $set: updates },
      { returnDocument: "after", runValidators: true },
    )
      .select("-password -updatedAt")
      .lean()) as UserWithId | null;
  }

  static async findPaginatedUsers(query: UserQueryOptions = {}): Promise<{
    users: UserWithId[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter = UserRepository.buildFilter(query);
    const sortOrder = parseSort(query.sort, VALID_USER_SORT_FIELDS);
    const { skip, limit, page } = parsePagination(query);

    const [users, total] = await Promise.all([
      UserModel.find(filter)
        .select("-password")
        .sort(sortOrder)
        .skip(skip)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(filter),
    ]);

    return { users: users as UserWithId[], total, page, limit };
  }

  static async countUsers(filter: Record<string, any> = {}): Promise<number> {
    return await UserModel.countDocuments(filter);
  }

  static async updateUserStatusAndRoleById(
    userId: string | Types.ObjectId,
    updateFields: Partial<IUser>,
  ): Promise<UserWithId | null> {
    return (await UserModel.findByIdAndUpdate(userId, updateFields, {
      returnDocument: "after",
      runValidators: true,
    })
      .select("-password")
      .lean()) as UserWithId | null;
  }

  /**
   * NOTE: Removing refresh tokens forces all logged-in devices to log out.
   */
  static async revokeAllSessionsByUserId(
    userId: string | Types.ObjectId,
  ): Promise<{ acknowledged: boolean; deletedCount: number }> {
    return await RefreshTokenModel.deleteMany({ userId }).lean();
  }

  static async countOrdersByUserId(
    userId: string | Types.ObjectId,
  ): Promise<number> {
    return await OrderModel.countDocuments({ userId: userId.toString() });
  }

  static async findRecentOrdersByUserId(
    userId: string | Types.ObjectId,
    limit = 5,
  ): Promise<Array<IOrder & { _id: Types.ObjectId }>> {
    return (await OrderModel.find({ userId: userId.toString() })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select(
        "orderId subTotal orderStatus paymentStatus shippingStatus createdAt orderSnapshot",
      )
      .lean()) as unknown as Array<IOrder & { _id: Types.ObjectId }>;
  }

  /**
   * Calculates total paid money spent by a user.
   *
   * NOTE: Only orders with status PAID are included so failed or pending
   * orders do not add into the customer's lifetime spend total.
   */
  static async calculateTotalSpentByUserId(
    userId: string | Types.ObjectId,
  ): Promise<number> {
    const result = await OrderModel.aggregate([
      {
        $match: {
          userId: userId.toString(),
          paymentStatus: PAYMENT_STATUS.PAID,
        },
      },
      {
        $group: {
          _id: null,
          totalSpent: { $sum: "$subTotal" },
        },
      },
    ]);

    return result[0]?.totalSpent || 0;
  }
}
