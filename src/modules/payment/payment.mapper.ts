import { PAYMENT_STATUS, type PaymentStatus } from "#constants/index.js";

export class PaymentMapper {
  /**
   * Maps gateway payment statuses to internal store statuses.
   */
  static toPaymentStatus(gatewayStatus: string): PaymentStatus {
    switch (gatewayStatus?.toLowerCase()) {
      case "initiated":
      case "processing":
        return PAYMENT_STATUS.PENDING;
      case "success":
        return PAYMENT_STATUS.PAID;
      case "failed":
        return PAYMENT_STATUS.FAILED;
      case "partially_refunded":
        return PAYMENT_STATUS.PARTIALLY_REFUNDED;
      case "refunded":
        return PAYMENT_STATUS.REFUNDED;
      default:
        return PAYMENT_STATUS.PENDING;
    }
  }

  /**
   * Formats payment session details for the frontend checkout SDK.
   */
  static toClientPaymentDetails(paymentDetails: Record<string, any>) {
    const resolvedKey = paymentDetails.keyId || paymentDetails.key;

    return {
      ...paymentDetails,
      key: resolvedKey,
      keyId: resolvedKey,
      razorpayKeyId: resolvedKey,
    };
  }
}
