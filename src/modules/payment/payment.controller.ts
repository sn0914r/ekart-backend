import type { Request, Response } from "express";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { PaymentService } from "./payment.service.js";
import { logger } from "#utils/logger.js";

export class PaymentController {
  static async createPaymentOrder(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { orderId, method } = req.body;
    const { userId } = req.user!;

    const paymentDetails = await PaymentService.createPaymentOrder({
      orderId,
      userId,
      method,
    });

    return ApiResponse.success(
      res,
      "Payment order created successfully",
      paymentDetails,
    );
  }

  static async processPaymentWebhook(
    req: Request,
    res: Response,
  ): Promise<Response> {
    logger.info(`WEBHOOK RECEIVED: ${JSON.stringify(req.body)}`);
    await PaymentService.processPaymentWebhook(req.body);
    logger.info(`WEBHOOK PROCESSED for orderId: ${req.body?.orderId}`);
    return ApiResponse.success(res, "Webhook processed");
  }
}
