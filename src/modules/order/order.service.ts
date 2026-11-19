import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  SHIPPING_TRANSITIONS,
  ORDER_EMAIL_TEMPLATES,
  ORDER_TIMELINE_LABELS,
  ERROR_CODES,
  USER_ROLES,
  type ShippingStatus,
} from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { emailQueue } from "#queues/email.queue.js";
import { redisClient } from "#clients/redis.js";
import { PaymentOrchestratorProvider } from "#providers/paymentOrchestrator.provider.js";
import { logger } from "#utils/logger.js";
import {
  OrderRepository,
  type FindOrdersQuery,
  type OrderWithId,
} from "./order.repository.js";
import type {
  IShippingAddress,
  IOrderItem,
  IStatusHistory,
} from "#db/models/order.model.js";
import type { ICart } from "#db/models/cart.model.js";
import type { IProduct } from "#db/models/product.model.js";
import type { Types } from "mongoose";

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

export class OrderService {
  static async createOrder({
    userId,
    email,
    shippingAddress,
  }: CreateOrderServiceParams): Promise<{
    orderId: string | Types.ObjectId;
    subTotal: number;
  }> {
    const cart = await OrderRepository.findCartByUserId(userId);
    if (!cart || cart.items.length === 0) {
      throw new AppError("Cart is Empty", 400, ERROR_CODES.BAD_REQUEST_ERROR);
    }

    const productIds = cart.items.map((i) => i.productId);
    const products = await OrderRepository.findProductsForOrder(productIds);
    const orderSnapshot = OrderService.prepareOrderSnapshot(cart, products);
    const totalAmount = orderSnapshot.reduce(
      (sum, item) => sum + (item.lineTotal || 0),
      0,
    );

    const order = await OrderRepository.createOrderAndClearCart({
      userId,
      email,
      shippingAddress,
      orderSnapshot,
      subTotal: totalAmount,
    });

    return { orderId: order._id, subTotal: order.subTotal || totalAmount };
  }

  static async getUserOrders(userId: string, query: FindOrdersQuery = {}) {
    return await OrderRepository.findOrders(query, { userId });
  }

  static async getUserOrderById(userId: string, orderId: string) {
    return await OrderService.getOrderWithTimeline(orderId, userId);
  }

  static async adminGetOrders(query: FindOrdersQuery = {}) {
    return await OrderRepository.findOrders(query);
  }

  static async adminGetOrderById(orderId: string) {
    return await OrderService.getOrderWithTimeline(orderId);
  }

  static async cancelOrder(
    userId: string,
    orderId: string,
  ): Promise<OrderWithId> {
    const existingOrder = await OrderRepository.findCancellableOrder(
      orderId,
      userId,
    );

    if (!existingOrder) {
      const exists = await OrderRepository.findOrderById(orderId, userId);
      throw new AppError(
        exists ? "Order cannot be cancelled" : "Order not found",
        404,
        ERROR_CODES.NOT_FOUND_ERROR,
      );
    }

    const isPaid =
      existingOrder.paymentStatus === PAYMENT_STATUS.PAID ||
      existingOrder.orderStatus === ORDER_STATUS.CONFIRMED;

    let refundData: any = null;
    if (isPaid && existingOrder.paymentDetails?.poePaymentId) {
      logger.info(`Automated refund for order ${orderId}`);
      refundData = await PaymentOrchestratorProvider.createRefund({
        paymentId: existingOrder.paymentDetails.poePaymentId,
        amountInRupees: existingOrder.subTotal || 0,
        reason: "Order cancelled by customer",
        idempotencyKey: `cancel_refund_${orderId}`,
      });
    }

    const targetPaymentStatus = isPaid
      ? PAYMENT_STATUS.REFUNDED
      : PAYMENT_STATUS.CANCELLED;

    const { cancelledOrder, updatedProductIds } =
      await OrderRepository.cancelOrderWithStockRestoration(orderId, userId, {
        targetPaymentStatus,
        refundData,
        isPaid,
        orderSnapshot: existingOrder.orderSnapshot,
      });

    if (isPaid && updatedProductIds.length > 0) {
      await Promise.all(
        updatedProductIds.map((id) =>
          redisClient.del(`product:${id}`).catch(() => {}),
        ),
      );
    }

    const cancelEmail = ORDER_EMAIL_TEMPLATES[ORDER_STATUS.CANCELLED];
    if (cancelledOrder.email) {
      await emailQueue.add("order-cancelled-email", {
        template: "order-cancelled",
        to: cancelledOrder.email,
        subject: cancelEmail.subject,
        payload: {
          orderId: cancelledOrder.orderId,
          message: cancelEmail.message,
        },
      });
    }

    return cancelledOrder;
  }

  static async getOrderRefunds(orderId: string, user: UserAuthContext) {
    const scopedUserId = user.role === USER_ROLES.USER ? user.userId : null;
    const order = await OrderRepository.findOrderById(orderId, scopedUserId);
    if (!order) {
      throw new AppError("Order not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const poePaymentId = order.paymentDetails?.poePaymentId;
    if (!poePaymentId) {
      return {
        orderId: order.orderId,
        paymentStatus: order.paymentStatus,
        refunds: [],
      };
    }

    try {
      const refunds =
        await PaymentOrchestratorProvider.getRefundsByPaymentId(poePaymentId);
      return {
        orderId: order.orderId,
        poePaymentId,
        paymentStatus: order.paymentStatus,
        refunds,
      };
    } catch (error: any) {
      logger.warn(`Failed to fetch fresh refunds from POE: ${error.message}`);
      return {
        orderId: order.orderId,
        poePaymentId,
        paymentStatus: order.paymentStatus,
        refunds: order.paymentDetails?.refunds || [],
      };
    }
  }

  static async adminUpdateShippingStatus(
    orderId: string,
    userId: string,
    shippingStatus: string,
  ): Promise<{ shippingStatus: string | undefined }> {
    const order = await OrderRepository.findOrderById(orderId);
    if (!order) {
      throw new AppError("Order not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const allowed =
      SHIPPING_TRANSITIONS[order.shippingStatus as ShippingStatus];
    if (
      order.shippingStatus !== shippingStatus &&
      (!allowed || !allowed.includes(shippingStatus as ShippingStatus))
    ) {
      throw new AppError(
        `Shipping status cannot be changed from ${order.shippingStatus} to ${shippingStatus}`,
        409,
        ERROR_CODES.BAD_REQUEST_ERROR,
      );
    }

    const updatedOrder = await OrderRepository.updateShippingStatus(
      orderId,
      userId,
      shippingStatus,
    );

    const emailConfig = (ORDER_EMAIL_TEMPLATES as any)[shippingStatus];
    if (emailConfig && order.email) {
      await emailQueue.add("order-shipping-status-email", {
        template: "order-shipping-status-update",
        to: order.email,
        subject: emailConfig.subject,
        payload: {
          orderId: order.orderId,
          status: shippingStatus,
          message: emailConfig.message,
        },
      });
    }

    return { shippingStatus: updatedOrder?.shippingStatus };
  }

  // --- Private Helpers ---

  private static async getOrderWithTimeline(
    orderId: string,
    userId: string | null = null,
  ): Promise<any> {
    const order = await OrderRepository.findOrderById(orderId, userId);
    if (!order) {
      throw new AppError("Order not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const timeline = OrderService.createTimeline(order);

    if (userId) {
      const {
        orderStatusHistory,
        paymentStatusHistory,
        shippingStatusHistory,
        ...cleanOrder
      } = order;
      return { ...cleanOrder, timeline };
    }

    return { ...order, timeline };
  }

  private static prepareOrderSnapshot(
    cart: ICart,
    products: (IProduct & { _id: Types.ObjectId })[],
  ): IOrderItem[] {
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    return cart.items.map(({ productId, quantity }) => {
      const product = productMap.get(productId.toString());
      if (!product) {
        throw new AppError(
          `Product not available: ${productId}`,
          404,
          ERROR_CODES.NOT_FOUND_ERROR,
        );
      }
      if (product.stock < quantity) {
        throw new AppError(
          `Item (${product.name}) out of stock, available: ${product.stock}`,
          409,
          ERROR_CODES.BAD_REQUEST_ERROR,
        );
      }
      return {
        productId: product._id,
        quantity,
        name: product.name,
        unitPrice: product.price,
        imageUrl: product.images?.[0] || undefined,
        lineTotal: product.price * quantity,
      };
    });
  }

  private static createTimeline({
    paymentStatusHistory = [],
    orderStatusHistory = [],
    shippingStatusHistory = [],
  }: {
    paymentStatusHistory?: IStatusHistory[];
    orderStatusHistory?: IStatusHistory[];
    shippingStatusHistory?: IStatusHistory[];
  }): TimelineEvent[] {
    const mapEvents = (
      history: IStatusHistory[],
      type: string,
      labels: Record<string, string>,
    ): TimelineEvent[] =>
      history.map(({ status, at }) => ({
        type,
        status: status || "",
        label: (status && labels[status]) || status || "",
        at,
      }));

    const paymentEvents =
      paymentStatusHistory.length > 1
        ? paymentStatusHistory.slice(1)
        : paymentStatusHistory;

    return [
      ...mapEvents(orderStatusHistory, "ORDER", ORDER_TIMELINE_LABELS.ORDER),
      ...mapEvents(
        shippingStatusHistory,
        "SHIPPING",
        ORDER_TIMELINE_LABELS.SHIPPING,
      ),
      ...mapEvents(paymentEvents, "PAYMENT", ORDER_TIMELINE_LABELS.PAYMENT),
    ].sort(
      (a, b) =>
        new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime(),
    );
  }
}

