import UserModel, { type IUser } from "#db/models/user.model.js";
import RefreshTokenModel from "#db/models/refreshTokens.model.js";
import OrderModel, { type IOrder } from "#db/models/order.model.js";
import {
  PAYMENT_STATUS,
  USER_ROLES,
  VALID_USER_SORT_FIELDS,
} from "#constants/index.js";
import { type Types } from "mongoose";

export interface UserQueryOptions {
  search?: string;
  role?: string;
  isActive?: string | boolean;
  sort?: string;
  page?: number | string;
  limit?: number | string;
}

export class UserRepository {
  private static buildFilter(
    query: UserQueryOptions = {},
  ): Record<string, any> {
    const { search = null, role = null, isActive = null } = query;

    const filters: Record<string, any> = {
      isDeleted: { $ne: true },
    };

    if (search && search.trim()) {
      const trimmed = search.trim();
      filters.$or = [
        { name: { $regex: trimmed, $options: "i" } },
        { email: { $regex: trimmed, $options: "i" } },
        { phone: { $regex: trimmed, $options: "i" } },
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

  private static buildSort(
    query: UserQueryOptions = {},
  ): Record<string, 1 | -1> {
    const { sort = null } = query;
    const sortOptions: Record<string, 1 | -1> = {};

    if (!sort) {
      sortOptions.createdAt = -1;
      return sortOptions;
    }

    const sortedFields = sort.split(",");
    const filteredSortFields = sortedFields.filter((field) =>
      VALID_USER_SORT_FIELDS.includes(field.trim() as any),
    );

    filteredSortFields.forEach((field) => {
      const cleanField = field.trim();
      const isDesc = cleanField.startsWith("-") ? -1 : 1;
      const propName = isDesc === -1 ? cleanField.slice(1) : cleanField;

      sortOptions[propName] = isDesc;
    });

    if (!sortOptions.createdAt) {
      sortOptions.createdAt = -1;
    }

    return sortOptions;
  }

  private static buildPagination(query: UserQueryOptions = {}): {
    page: number;
    limit: number;
    skip: number;
  } {
    const { page = 1, limit = 10 } = query;

    let pageNum = parseInt(String(page), 10);
    let limitNum = parseInt(String(limit), 10);

    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    if (isNaN(limitNum) || limitNum < 1) limitNum = 10;

    limitNum = Math.min(limitNum, 50);
    const skip = (pageNum - 1) * limitNum;

    return { page: pageNum, limit: limitNum, skip };
  }

  static async findUserById(
    userId: string | Types.ObjectId,
    selectFields = "-password -updatedAt",
  ): Promise<(IUser & { _id: Types.ObjectId }) | null> {
    return await UserModel.findById(userId).select(selectFields).lean();
  }

  static async updateUserProfileById(
    userId: string | Types.ObjectId,
    updates: Partial<IUser>,
  ): Promise<(IUser & { _id: Types.ObjectId }) | null> {
    return await UserModel.findOneAndUpdate(
      { _id: userId, isDeleted: { $ne: true } },
      { $set: updates },
      { returnDocument: "after", runValidators: true },
    )
      .select("-password -updatedAt")
      .lean();
  }

  static async findPaginatedUsers(query: UserQueryOptions = {}): Promise<{
    users: (IUser & { _id: Types.ObjectId })[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter = UserRepository.buildFilter(query);
    const sortOrder = UserRepository.buildSort(query);
    const { skip, limit, page } = UserRepository.buildPagination(query);

    const [users, total] = await Promise.all([
      UserModel.find(filter)
        .select("-password")
        .sort(sortOrder)
        .skip(skip)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(filter),
    ]);

    return { users: users as any, total, page, limit };
  }

  static async countUsers(filter: Record<string, any> = {}): Promise<number> {
    return await UserModel.countDocuments(filter);
  }

  static async updateUserStatusAndRoleById(
    userId: string | Types.ObjectId,
    updateFields: Partial<IUser>,
  ): Promise<(IUser & { _id: Types.ObjectId }) | null> {
    return await UserModel.findByIdAndUpdate(userId, updateFields, {
      returnDocument: "after",
      runValidators: true,
    })
      .select("-password")
      .lean();
  }

  static async revokeAllSessionsByUserId(
    userId: string | Types.ObjectId,
  ): Promise<any> {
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
      .lean()) as any;
  }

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
