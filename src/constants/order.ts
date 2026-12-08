export const ORDER_STATUS = {
  CREATED: "CREATED",
  CONFIRMED: "CONFIRMED",
  CANCELLED: "CANCELLED",
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const SHIPPING_STATUS = {
  PENDING: "PENDING",
  PACKED: "PACKED",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
} as const;

export type ShippingStatus =
  (typeof SHIPPING_STATUS)[keyof typeof SHIPPING_STATUS];

export const PAYMENT_STATUS = {
  PENDING: "PENDING",
  PAID: "PAID",
  FAILED: "FAILED",
  REFUND_PENDING: "REFUND PENDING",
  PARTIALLY_REFUNDED: "PARTIALLY REFUNDED",
  REFUNDED: "REFUNDED",
  CANCELLED: "CANCELLED",
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [ORDER_STATUS.CREATED]: [ORDER_STATUS.CONFIRMED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.CONFIRMED]: [ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.CANCELLED]: [],
} as const;

export const SHIPPING_TRANSITIONS: Record<
  ShippingStatus,
  readonly ShippingStatus[]
> = {
  [SHIPPING_STATUS.PENDING]: [
    SHIPPING_STATUS.PACKED,
    SHIPPING_STATUS.CANCELLED,
  ],
  [SHIPPING_STATUS.PACKED]: [SHIPPING_STATUS.SHIPPED],
  [SHIPPING_STATUS.SHIPPED]: [SHIPPING_STATUS.DELIVERED],
  [SHIPPING_STATUS.DELIVERED]: [],
  [SHIPPING_STATUS.CANCELLED]: [],
} as const;

export const ORDER_TIMELINE_LABELS = {
  PAYMENT: {
    [PAYMENT_STATUS.PAID]: "Payment received",
    [PAYMENT_STATUS.PENDING]: "Payment pending",
    [PAYMENT_STATUS.FAILED]: "Payment failed",
    [PAYMENT_STATUS.REFUND_PENDING]: "Refund initiated",
    [PAYMENT_STATUS.PARTIALLY_REFUNDED]: "Partially refunded",
    [PAYMENT_STATUS.REFUNDED]: "Payment refunded",
    [PAYMENT_STATUS.CANCELLED]: "Payment cancelled",
  },
  ORDER: {
    [ORDER_STATUS.CREATED]: "Order placed",
    [ORDER_STATUS.CONFIRMED]: "Order confirmed",
    [ORDER_STATUS.CANCELLED]: "Order cancelled",
  },
  SHIPPING: {
    [SHIPPING_STATUS.PENDING]: "Awaiting shipment",
    [SHIPPING_STATUS.PACKED]: "Order packed",
    [SHIPPING_STATUS.SHIPPED]: "Order shipped",
    [SHIPPING_STATUS.DELIVERED]: "Order delivered",
    [SHIPPING_STATUS.CANCELLED]: "Shipment cancelled",
  },
} as const;

export const ORDER_EMAIL_TEMPLATES = {
  [SHIPPING_STATUS.PACKED]: {
    subject: "Your Order Has Been Packed",
    message: "Good news! Your order has been packed and is ready for shipment.",
  },
  [SHIPPING_STATUS.SHIPPED]: {
    subject: "Your Order Has Been Shipped",
    message:
      "Your order has been shipped and is on its way to your delivery address.",
  },
  [SHIPPING_STATUS.DELIVERED]: {
    subject: "Order Delivered",
    message:
      "Your order has been successfully delivered. We hope you enjoy your purchase.",
  },
  [ORDER_STATUS.CANCELLED]: {
    subject: "Order Cancelled",
    message: "Your order has been cancelled.",
  },
} as const;

export const VALID_ORDER_SORT_FIELDS = [
  "orderId",
  "email",
  "subTotal",
  "paymentStatus",
  "shippingStatus",
  "orderStatus",
  "createdAt",
  "-orderId",
  "-email",
  "-subTotal",
  "-paymentStatus",
  "-shippingStatus",
  "-orderStatus",
  "-createdAt",
] as const;

export const AUDIT_ACTORS = {
  SYSTEM: "SYSTEM",
  USER: "USER",
  ADMIN: "ADMIN",
} as const;

export type AuditActor = (typeof AUDIT_ACTORS)[keyof typeof AUDIT_ACTORS];
