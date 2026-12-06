import { type Types } from "mongoose";
import { AUDIT_ACTORS, type AuditActor } from "#constants/index.js";
import {
  type IOrder,
  type IOrderItem,
  type IShippingAddress,
} from "#db/models/order.model.js";
import { type PaginationInput } from "#utils/pagination.util.js";

export { AUDIT_ACTORS, type AuditActor };

export type OrderWithId = IOrder & { _id: Types.ObjectId | string };

export interface FindOrdersQuery extends PaginationInput {
  sort?: string;
  search?: string;
  paymentStatus?: string;
  orderStatus?: string;
  shippingStatus?: string;
}

export interface PaginationResult {
  page: number;
  limit: number;
  totalPages: number;
  totalOrders: number;
}

export interface CreateOrderData {
  userId: string;
  email: string;
  shippingAddress: IShippingAddress;
  orderSnapshot: IOrderItem[];
  subTotal: number;
}

export interface OrderRefundData {
  refundId: string;
  paymentId?: string;
  gatewayRefundId?: string | null;
  amountInRupees: number;
  status?: string;
  reason?: string | null;
  createdAt?: Date;
  [key: string]: unknown;
}

export interface CancelOrderWithStockRestorationParams {
  targetPaymentStatus: string;
  refundData?: OrderRefundData | null;
  isPaid: boolean;
  orderSnapshot: IOrderItem[];
}

export interface CreateOrderServiceParams {
  userId: string;
  email: string;
  shippingAddress: IShippingAddress;
}

export interface UserAuthContext {
  userId: string;
  role: string;
  email?: string;
}

export interface TimelineEvent {
  type: string;
  status: string;
  label: string;
  at: Date | undefined;
}
