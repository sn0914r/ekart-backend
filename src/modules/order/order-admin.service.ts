import {
  SHIPPING_TRANSITIONS,
  ORDER_EMAIL_TEMPLATES,
  ERROR_CODES,
  type ShippingStatus,
} from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { emailQueue } from "#queues/email.queue.js";
import { logger } from "#utils/logger.js";
import { OrderRepository } from "./order.repository.js";
import { OrderMapper } from "./order.mapper.js";
import { type FindOrdersQuery } from "./order.types.js";

/**
 * Admin actions for viewing and updating orders.
 */
export class OrderAdminService {
  /**
   * Gets a list of orders.
   */
  static async adminGetOrders(query: FindOrdersQuery = {}) {
    return await OrderRepository.findOrders(query);
  }

  /**
   * Gets full order details for an admin.
   */
  static async adminGetOrderById(orderId: string) {
    const order = await OrderRepository.findOrderByIdOrFail(orderId);
    return OrderMapper.toOrderDetailDTO(order, false);
  }

  /**
   * Updates shipping status and sends an email to the customer.
   */
  static async adminUpdateShippingStatus(
    orderId: string,
    userId: string,
    shippingStatus: string,
  ): Promise<{ shippingStatus: string | undefined }> {
    const order = await OrderRepository.findOrderByIdOrFail(orderId);

    // NOTE: Only allow valid shipping steps in order (cannot skip steps).
    const currentStatus = order.shippingStatus as ShippingStatus;
    const nextStatus = shippingStatus as ShippingStatus;
    const isAllowedTransition =
      currentStatus === nextStatus ||
      Boolean(SHIPPING_TRANSITIONS[currentStatus]?.includes(nextStatus));

    if (!isAllowedTransition) {
      throw new AppError(
        `Shipping status cannot be changed from ${currentStatus} to ${nextStatus}`,
        409,
        ERROR_CODES.BAD_REQUEST_ERROR,
      );
    }

    const updatedOrder = await OrderRepository.updateShippingStatus(
      orderId,
      userId,
      shippingStatus,
    );

    // NOTE: Send email in the background by email queue
    const emailConfig =
      ORDER_EMAIL_TEMPLATES[nextStatus as keyof typeof ORDER_EMAIL_TEMPLATES];
    if (emailConfig && order.email) {
      emailQueue
        .add("order-shipping-status-email", {
          template: "order-shipping-status-update",
          to: order.email,
          subject: emailConfig.subject,
          payload: {
            orderId: order.orderId,
            status: shippingStatus,
            message: emailConfig.message,
          },
        })
        .catch((error) => {
          logger.error("Failed to enqueue shipping status email:", error);
        });
    }

    return { shippingStatus: updatedOrder?.shippingStatus };
  }
}
