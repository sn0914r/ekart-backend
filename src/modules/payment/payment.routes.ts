import { Router } from "express";
import { rateLimiter } from "#middlewares/rateLimiter.middleware.js";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { validate } from "#middlewares/validation.middleware.js";
import { USER_ROLES, RATE_LIMIT } from "#constants/index.js";
import { createPaymentOrderSchema } from "./payment.schema.js";
import { PaymentController } from "./payment.controller.js";
import { verifyPaymentWebhookSignature } from "./payment.middleware.js";

export const paymentRouter: Router = Router();

paymentRouter.post(
  "/payments/initiate",
  rateLimiter(
    RATE_LIMIT.CREATE_PAYMENT.MAX,
    RATE_LIMIT.CREATE_PAYMENT.ROUTE,
    RATE_LIMIT.CREATE_PAYMENT.WINDOW_MS,
  ),
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(createPaymentOrderSchema),
  PaymentController.createPaymentOrder,
);

paymentRouter.post(
  "/payments/webhook/verify",
  verifyPaymentWebhookSignature,
  PaymentController.processPaymentWebhook,
);
