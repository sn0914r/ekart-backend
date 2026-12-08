import { type Types } from "mongoose";
import { type PaginationInput } from "#utils/pagination.util.js";
import { type IUser } from "#db/models/user.model.js";

export type UserWithId = IUser & { _id: Types.ObjectId };

export interface UserQueryOptions extends PaginationInput {
  search?: string;
  role?: string;
  isActive?: string | boolean;
  sort?: string;
}

export interface FormattedUserProfile {
  id: Types.ObjectId | string;
  name?: string;
  email: string;
  phone: string | null;
  createdAt?: Date;
  role?: string;
}

export interface UserProfileOverviewResult {
  user: FormattedUserProfile;
  stats: {
    totalOrders: number;
    cartItemsCount: number;
    wishlistItemsCount: number;
  };
  recentOrders: FormattedRecentOrder[];
}

export interface UpdateProfileInput {
  name?: string;
  phone?: string;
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

export interface UserAdminOverviewStats {
  totalOrders: number;
  totalSpent: number;
  cartItemsCount: number;
  wishlistItemsCount: number;
}

export interface AdminOverviewUser {
  id: Types.ObjectId | string;
  name?: string;
  email: string;
  phone: string | null;
  role?: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AdminUserOverviewResult {
  user: AdminOverviewUser;
  stats: UserAdminOverviewStats;
  recentOrders: FormattedRecentOrder[];
}

export interface AdminUserItem {
  id: Types.ObjectId | string;
  _id: Types.ObjectId | string;
  name?: string;
  email: string;
  role: string;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
  [key: string]: unknown;
}
