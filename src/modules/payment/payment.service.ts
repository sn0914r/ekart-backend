import { nanoid } from "nanoid";
import { AUDIT_ACTORS, ERROR_CODES, PAYMENT_STATUS } from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { PaymentOrchestratorProvider } from "#providers/paymentOrchestrator.provider.js";
import { redisClient } from "#clients/redis.js";
import { emailQueue } from "#queues/email.queue.js";
import { logger } from "#utils/logger.js";
import { PaymentRepository } from "./payment.repository.js";
import { PaymentMapper } from "./payment.mapper.js";
import {
  type InitiatePaymentParams,
  type PaymentWebhookPayload,
} from "./payment.types.js";

export class PaymentService {
  /** Creates a payment session with the gateway and saves its tracking ID on the order. */
  static async createPaymentOrder({
    orderId,
    userId,
    method,
  }: InitiatePaymentParams): Promise<any> {
    const order = await PaymentRepository.findOrderById(orderId, userId);

    if (!order) {
      throw new AppError(
        "Order not found, payment failed",
        404,
        ERROR_CODES.NOT_FOUND_ERROR,
      );
    }

    const idempotencyKey = nanoid();
    const customerPhone = order.shippingAddress?.phone;
    const customerEmail = order.email;
    const orderAmountInRupees = order.subTotal || 0;

    const paymentDetails = await PaymentOrchestratorProvider.createOrder({
      amount: orderAmountInRupees,
      orderId,
      method,
      customer: {
        id: userId,
        phone: customerPhone,
        email: customerEmail,
      },
      idempotencyKey,
    });

    const { paymentId, gateway } = paymentDetails;

    const lastHistory =
      order.paymentStatusHistory?.[order.paymentStatusHistory.length - 1];
    const pushHistory =
      !lastHistory || lastHistory.status !== PAYMENT_STATUS.PENDING;

    await PaymentRepository.updatePaymentInitiation(orderId, {
      paymentId,
      gateway,
      method,
      userId,
      pushHistory,
    });

    logger.info("PAYMENT INITIATED");
    logger.info(JSON.stringify(paymentDetails));

    return PaymentMapper.toClientPaymentDetails(paymentDetails);
  }

  /** Processes gateway webhook events to confirm paid orders or record payment failures. */
  static async processPaymentWebhook(
    payload: PaymentWebhookPayload,
  ): Promise<void> {
    const order = await PaymentRepository.findOrderById(payload.orderId);

    // Stop early if order does not exist or was already confirmed and paid.
    if (!order || order.paymentStatus === PAYMENT_STATUS.PAID) {
      return;
    }

    const orderPaymentStatus = PaymentMapper.toPaymentStatus(payload.status);

    if (payload.status === "success") {
      const { updatedProductIds } =
        await PaymentRepository.deductStockAndConfirmOrder(order, {
          paymentStatus: orderPaymentStatus,
          paymentId: payload.paymentId,
          gateway: payload.gateway,
          method: payload.method,
          userId: AUDIT_ACTORS.SYSTEM,
        });

      // NOTE: Clear cached products so updated stock numbers show immediately in store.
      await Promise.all(
        updatedProductIds.map((productId) =>
          redisClient.del(`product:${productId}`).catch(() => {}),
        ),
      );

      if (order.email) {
        emailQueue
          .add("order-confirmation-email", {
            template: "order-confirmation",
            to: order.email,
            subject: "Order Confirmed",
            payload: {
              orderId: order.orderId,
              totalAmount: order.subTotal,
            },
          })
          .catch((error) => {
            logger.error("Failed to enqueue order confirmation email:", error);
          });
      }
    } else {
      await PaymentRepository.updatePaymentStatus(order._id, {
        paymentStatus: orderPaymentStatus,
        paymentId: payload.paymentId,
        gateway: payload.gateway,
        method: payload.method,
        userId: AUDIT_ACTORS.SYSTEM,
      });
    }
  }
}
