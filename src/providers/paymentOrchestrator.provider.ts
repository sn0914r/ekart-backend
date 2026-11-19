import { configs } from "#configs/index.js";
import { AppError } from "#errors/AppError.js";
import { logger } from "#utils/logger.js";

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

export class PaymentOrchestratorProvider {
  /**
   * Initiates a payment order with the Payment Orchestrator Engine (POE)
   */
  static async createOrder({
    amount,
    orderId,
    method,
    customer,
    idempotencyKey,
  }: POECreateOrderParams): Promise<any> {
    logger.info("SENDING REQUEST TO POE");

    const apiResponse = await fetch(
      `${configs.paymentService.apiUrl}/payments/initiate`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "idempotency-key": idempotencyKey,
          "x-api-key": configs.paymentService.Secret || "",
        },
        body: JSON.stringify({
          amount,
          method,
          orderId,
          customer,
        }),
      },
    );

    logger.info("POE REQUEST COMPLETES");

    const paymentDetails: any = await apiResponse.json();

    if (!paymentDetails.success) {
      logger.error(JSON.stringify(paymentDetails));
      throw new AppError(
        paymentDetails.message,
        apiResponse.status,
        paymentDetails.errorCode,
        paymentDetails.errors || null,
      );
    }

    return paymentDetails.data;
  }

  /**
   * Initiates a refund with the Payment Orchestrator Engine (POE)
   */
  static async createRefund({
    paymentId,
    amountInRupees,
    reason,
    idempotencyKey,
  }: POECreateRefundParams): Promise<any> {
    logger.info("SENDING REFUND REQUEST TO POE");

    const apiResponse = await fetch(
      `${configs.paymentService.apiUrl}/refunds`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "idempotency-key": idempotencyKey,
          "x-api-key": configs.paymentService.Secret || "",
        },
        body: JSON.stringify({
          paymentId,
          amountInRupees,
          reason,
        }),
      },
    );

    logger.info("POE REFUND REQUEST COMPLETES");

    const refundDetails: any = await apiResponse.json();

    if (!refundDetails.success) {
      logger.error(`POE REFUND FAILED: ${JSON.stringify(refundDetails)}`);
      throw new AppError(
        refundDetails.message,
        apiResponse.status,
        refundDetails.errorCode,
        refundDetails.errors || null,
      );
    }

    return refundDetails.data;
  }

  /**
   * Fetches details of a specific refund by Refund ID
   */
  static async getRefundById(refundId: string): Promise<any> {
    const apiResponse = await fetch(
      `${configs.paymentService.apiUrl}/refunds/${refundId}`,
      {
        method: "GET",
        headers: {
          "x-api-key": configs.paymentService.Secret || "",
        },
      },
    );

    const data: any = await apiResponse.json();

    if (!data.success) {
      throw new AppError(data.message, apiResponse.status, data.errorCode);
    }

    return data.data;
  }

  /**
   * Lists all refunds for a specific POE payment ID
   */
  static async getRefundsByPaymentId(paymentId: string): Promise<any[]> {
    const apiResponse = await fetch(
      `${configs.paymentService.apiUrl}/refunds/payment/${paymentId}`,
      {
        method: "GET",
        headers: {
          "x-api-key": configs.paymentService.Secret || "",
        },
      },
    );

    const data: any = await apiResponse.json();

    if (!data.success) {
      throw new AppError(data.message, apiResponse.status, data.errorCode);
    }

    return data.data;
  }
}

