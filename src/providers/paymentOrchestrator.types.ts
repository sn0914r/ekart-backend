import { type OrderRefundData } from "#modules/order/order.types.js";

export interface POECustomer {
  id: string;
  phone?: string;
  email?: string;
}

export interface POECreateOrderParams {
  amount: number;
  orderId: string;
  method?: string;
  customer: POECustomer;
  idempotencyKey: string;
}

export interface POECreateRefundParams {
  paymentId: string;
  amountInRupees: number;
  reason?: string;
  idempotencyKey: string;
}

export interface POEOrderData {
  paymentId: string;
  gateway: string;
  orderId?: string;
  amount: number;
  status: string;
  clientSecret?: string;
  paymentLink?: string;
  [key: string]: unknown;
}

export type POERefundData = OrderRefundData;

export interface POEResponse<T = unknown> {
  success: boolean;
  message?: string;
  errorCode?: string;
  errors?: unknown;
  data?: T;
}
