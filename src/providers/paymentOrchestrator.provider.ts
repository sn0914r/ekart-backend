import { configs } from "#configs/index.js";
import { AppError } from "#errors/AppError.js";
import { ERROR_CODES } from "#constants/index.js";
import { logger } from "#utils/logger.js";
import {
  type POECreateOrderParams,
  type POECreateRefundParams,
  type POEOrderData,
  type POERefundData,
  type POEResponse,
} from "./paymentOrchestrator.types.js";

export type * from "./paymentOrchestrator.types.js";

/**
 * Talks to payment service to collect payments and give refunds.
 */
export class PaymentOrchestratorProvider {
  /**
   * Sends web requests to the payment service safely.
   *
   * NOTE: Catches internet drops or server crashes so the whole app does not go down.
   */
  private static async safeFetch(
    url: string,
    options: RequestInit,
  ): Promise<Response> {
    try {
      return await fetch(url, options);
    } catch (error) {
      logger.error(`POE connection error for ${url}:`, error);
      throw new AppError(
        "Payment service is temporarily unreachable",
        503,
        ERROR_CODES.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Asks the payment service to start a new payment for an order.
   *
   * NOTE: The key stops customers from being charged twice if the internet cuts out and retries.
   */
  static async createOrder({
    amount,
    orderId,
    method,
    customer,
    idempotencyKey,
  }: POECreateOrderParams): Promise<POEOrderData> {
    logger.info("SENDING REQUEST TO POE");

    const apiResponse = await this.safeFetch(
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

    const paymentDetails =
      (await apiResponse.json()) as POEResponse<POEOrderData>;

    if (!paymentDetails.success || !paymentDetails.data) {
      logger.error(JSON.stringify(paymentDetails));
      throw new AppError(
        paymentDetails.message || "Payment initiation failed",
        apiResponse.status,
        paymentDetails.errorCode || ERROR_CODES.INTERNAL_SERVER_ERROR,
        paymentDetails.errors || null,
      );
    }

    return paymentDetails.data;
  }

  /**
   * Asks the payment service for refund to the customer.
   *
   * NOTE: The key prevents sending the refund twice if the request is sent again.
   */
  static async createRefund({
    paymentId,
    amountInRupees,
    reason,
    idempotencyKey,
  }: POECreateRefundParams): Promise<POERefundData> {
    logger.info("SENDING REFUND REQUEST TO POE");

    const apiResponse = await this.safeFetch(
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

    const refundDetails =
      (await apiResponse.json()) as POEResponse<POERefundData>;

    if (!refundDetails.success || !refundDetails.data) {
      logger.error(`POE REFUND FAILED: ${JSON.stringify(refundDetails)}`);
      throw new AppError(
        refundDetails.message || "Refund request failed",
        apiResponse.status,
        refundDetails.errorCode || ERROR_CODES.INTERNAL_SERVER_ERROR,
        refundDetails.errors || null,
      );
    }

    return refundDetails.data;
  }

  /**
   * Checks the status of a single refund using its refund ID.
   */
  static async getRefundById(refundId: string): Promise<POERefundData> {
    const apiResponse = await this.safeFetch(
      `${configs.paymentService.apiUrl}/refunds/${refundId}`,
      {
        method: "GET",
        headers: {
          "x-api-key": configs.paymentService.Secret || "",
        },
      },
    );

    const data = (await apiResponse.json()) as POEResponse<POERefundData>;

    if (!data.success || !data.data) {
      throw new AppError(
        data.message || "Failed to fetch refund details",
        apiResponse.status,
        data.errorCode || ERROR_CODES.INTERNAL_SERVER_ERROR,
      );
    }

    return data.data;
  }

  /**
   * Finds all refunds linked to one payment ID.
   */
  static async getRefundsByPaymentId(
    paymentId: string,
  ): Promise<POERefundData[]> {
    const apiResponse = await this.safeFetch(
      `${configs.paymentService.apiUrl}/refunds/payment/${paymentId}`,
      {
        method: "GET",
        headers: {
          "x-api-key": configs.paymentService.Secret || "",
        },
      },
    );

    const data = (await apiResponse.json()) as POEResponse<POERefundData[]>;

    if (!data.success || !data.data) {
      throw new AppError(
        data.message || "Failed to fetch payment refunds",
        apiResponse.status,
        data.errorCode || ERROR_CODES.INTERNAL_SERVER_ERROR,
      );
    }

    return data.data;
  }
}
