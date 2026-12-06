import { type Types } from "mongoose";
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  ORDER_EMAIL_TEMPLATES,
  ERROR_CODES,
  USER_ROLES,
} from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { emailQueue } from "#queues/email.queue.js";
import { redisClient } from "#clients/redis.js";
import { PaymentOrchestratorProvider } from "#providers/paymentOrchestrator.provider.js";
import { logger } from "#utils/logger.js";
import { OrderRepository } from "./order.repository.js";
import { OrderMapper } from "./order.mapper.js";
import {
  type OrderWithId,
  type FindOrdersQuery,
  type CreateOrderServiceParams,
  type UserAuthContext,
  type OrderRefundData,
} from "./order.types.js";

/**
 * Customer actions for placing, viewing, and cancelling orders.
 */
export class OrderCustomerService {
  /**
   * Creates an order from the user cart and empties the cart.
   */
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
    const orderSnapshot = OrderMapper.toSnapshot(cart, products);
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

  /**
   * Gets the logged-in customer's orders.
   */
  static async getUserOrders(userId: string, query: FindOrdersQuery = {}) {
    return await OrderRepository.findOrders(query, { userId });
  }

  /**
   * Gets single order details and tracking timeline for a customer.
   */
  static async getUserOrderById(userId: string, orderId: string) {
    const order = await OrderRepository.findOrderByIdOrFail(orderId, userId);
    return OrderMapper.toOrderDetailDTO(order, true);
  }

  /**
   * Cancels an order, refunds money if paid, and adds stock back.
   */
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
      if (exists) {
        throw new AppError(
          "Order cannot be cancelled",
          400,
          ERROR_CODES.BAD_REQUEST_ERROR,
        );
      }
      throw new AppError("Order not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const isPaid =
      existingOrder.paymentStatus === PAYMENT_STATUS.PAID ||
      existingOrder.orderStatus === ORDER_STATUS.CONFIRMED;

    let refundData: OrderRefundData | null = null;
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

    // NOTE: Clear cached products so store stock numbers update immediately.
    if (isPaid && updatedProductIds.length > 0) {
      await Promise.all(
        updatedProductIds.map((id) =>
          redisClient.del(`product:${id}`).catch(() => {}),
        ),
      );
    }

    // NOTE: Send cancellation email in the background without blocking the response.
    const cancelEmail = ORDER_EMAIL_TEMPLATES[ORDER_STATUS.CANCELLED];
    if (cancelledOrder.email) {
      emailQueue
        .add("order-cancelled-email", {
          template: "order-cancelled",
          to: cancelledOrder.email,
          subject: cancelEmail.subject,
          payload: {
            orderId: cancelledOrder.orderId,
            message: cancelEmail.message,
          },
        })
        .catch((error) => {
          logger.error("Failed to enqueue order cancellation email:", error);
        });
    }

    return cancelledOrder;
  }

  /**
   * Gets payment refund details for an order.
   */
  static async getOrderRefunds(orderId: string, user: UserAuthContext) {
    const scopedUserId = user.role === USER_ROLES.USER ? user.userId : null;
    const order = await OrderRepository.findOrderByIdOrFail(
      orderId,
      scopedUserId,
    );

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
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      logger.warn(`Failed to fetch fresh refunds from POE: ${message}`);
      return {
        orderId: order.orderId,
        poePaymentId,
        paymentStatus: order.paymentStatus,
        refunds: order.paymentDetails?.refunds || [],
      };
    }
  }
}
