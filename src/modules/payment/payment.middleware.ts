import type { Request, Response, NextFunction } from "express";
import { configs } from "#configs/index.js";
import { logger } from "#utils/logger.js";
import { verifyHmacSignature } from "#utils/crypto.util.js";

/**
 * Checks the cryptographic signature to make sure incoming webhooks come from the real payment service.
 */
export const verifyPaymentWebhookSignature = (
  req: Request,
  res: Response,
  next: NextFunction,
): void | Response => {
  logger.info("INCOMING WEBHOOK REQUEST");
  const signature = req.header("x-poe-webhook-signature");

  if (!signature) {
    logger.warn("WEBHOOK REJECTED: Missing signature header");
    return res
      .status(401)
      .json({ success: false, message: "Missing signature" });
  }

  // NOTE: Verifies the HMAC hash in constant time to prevent timing attacks.
  const isValid = verifyHmacSignature(
    req.body,
    configs.paymentService.Secret || "",
    signature,
  );

  if (!isValid) {
    logger.warn("WEBHOOK REJECTED: Invalid signature");
    return res.status(401).json({
      success: false,
      message: "Invalid signature",
    });
  }

  next();
};
