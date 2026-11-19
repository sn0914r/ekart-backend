import { Schema, model, type Document, type Types } from "mongoose";
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  SHIPPING_STATUS,
  type OrderStatus,
  type PaymentStatus,
  type ShippingStatus,
} from "#constants/index.js";

export interface IOrderItem {
  productId?: Types.ObjectId;
  quantity?: number;
  unitPrice?: number;
  name?: string;
  imageUrl?: string;
  lineTotal?: number;
}

export interface IRefund {
  refundId: string;
  gatewayRefundId?: string | null;
  amountInRupees: number;
  status?: string;
  reason?: string | null;
  createdAt?: Date;
}

export interface IPaymentDetails {
  poePaymentId?: string | null;
  gateway?: string | null;
  paymentMethod?: string | null;
  refunds?: IRefund[];
  failureCode?: string | null;
  failureReason?: string | null;
  failureDescription?: string | null;
}

export interface IStatusHistory {
  status?: string;
  at?: Date;
  by?: string;
}

export interface IShippingAddress {
  name?: string;
  address?: string;
  phone?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
}

export interface IOrder {
  currency?: string;
  userId?: string;
  email?: string;
  orderId?: string;
  orderSnapshot: IOrderItem[];
  subTotal?: number;
  isStockReverted?: boolean;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  shippingStatus: ShippingStatus;
  paymentDetails?: IPaymentDetails;
  orderStatusHistory: IStatusHistory[];
  shippingStatusHistory: IStatusHistory[];
  paymentStatusHistory: IStatusHistory[];
  shippingAddress?: IShippingAddress;
  idempotencyKey?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type OrderDocument = IOrder & Document;

const OrderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId },
    quantity: { type: Number },
    unitPrice: { type: Number },
    name: { type: String },
    imageUrl: { type: String },
    lineTotal: { type: Number },
  },
  { _id: false },
);

const RefundSchema = new Schema<IRefund>(
  {
    refundId: { type: String, required: true },
    gatewayRefundId: { type: String, default: null },
    amountInRupees: { type: Number, required: true },
    status: { type: String, default: "processed" },
    reason: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const PaymentSchema = new Schema<IPaymentDetails>(
  {
    poePaymentId: { type: String, default: null },
    gateway: { type: String, default: null },
    paymentMethod: { type: String, default: null },
    refunds: { type: [RefundSchema], default: [] },

    failureCode: { type: String, default: null },
    failureReason: { type: String, default: null },
    failureDescription: { type: String, default: null },
  },
  { _id: false },
);

const StatusHistorySchema = new Schema<IStatusHistory>(
  {
    status: { type: String },
    at: { type: Date },
    by: { type: String },
  },
  { _id: false },
);

const ShippingAddressSchema = new Schema<IShippingAddress>(
  {
    name: { type: String },
    address: { type: String },
    phone: { type: String },
    city: { type: String },
    state: { type: String },
    country: { type: String, default: "India" },
    pincode: { type: String },
  },
  { _id: false },
);

const OrderSchema = new Schema<IOrder>(
  {
    currency: { type: String, default: "INR" },
    userId: { type: String },
    email: { type: String },

    orderId: {
      type: String,
      unique: true,
      index: true,
    },

    orderSnapshot: { type: [OrderItemSchema], default: [] },

    subTotal: { type: Number, min: 0 },

    isStockReverted: { type: Boolean, default: false },

    orderStatus: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.CREATED,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    shippingStatus: {
      type: String,
      enum: Object.values(SHIPPING_STATUS),
      default: SHIPPING_STATUS.PENDING,
    },

    paymentDetails: { type: PaymentSchema },

    orderStatusHistory: { type: [StatusHistorySchema], default: [] },
    shippingStatusHistory: { type: [StatusHistorySchema], default: [] },
    paymentStatusHistory: { type: [StatusHistorySchema], default: [] },
    shippingAddress: { type: ShippingAddressSchema },

    idempotencyKey: { type: String },
  },
  { timestamps: true, versionKey: false },
);

OrderSchema.pre("save", function () {
  if (!this.orderId) {
    this.orderId = `EK-${this._id.toString().slice(-6).toUpperCase()}`;
  }
});

export const OrderModel = model<IOrder>("Order", OrderSchema);
export default OrderModel;
