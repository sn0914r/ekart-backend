import { Router } from "express";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { validate } from "#middlewares/validation.middleware.js";
import { USER_ROLES } from "#constants/index.js";
import { OrderController } from "./order.controller.js";
import {
  createOrderSchema,
  updateOrderStatusSchema,
  updateShippingStatusSchema,
  orderIdParamSchema,
} from "./order.schema.js";

export const orderRouter = Router();

// User Order Routes
orderRouter.get(
  "/orders",
  authenticate,
  requireRole([USER_ROLES.USER]),
  OrderController.getUserOrders,
);

orderRouter.post(
  "/orders",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(createOrderSchema),
  OrderController.createOrder,
);

orderRouter.get(
  "/orders/:id/refunds",
  authenticate,
  requireRole([USER_ROLES.USER, USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]),
  validate(orderIdParamSchema, "params"),
  OrderController.getOrderRefunds,
);

orderRouter.get(
  "/orders/:id",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(orderIdParamSchema, "params"),
  OrderController.getUserOrderById,
);

orderRouter.patch(
  "/orders/:id",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(orderIdParamSchema, "params"),
  validate(updateOrderStatusSchema),
  OrderController.cancelOrder,
);

// Admin Order Routes
orderRouter.get(
  "/admin/orders",
  authenticate,
  requireRole([USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]),
  OrderController.adminGetOrders,
);

orderRouter.get(
  "/admin/orders/:id",
  authenticate,
  requireRole([USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]),
  validate(orderIdParamSchema, "params"),
  OrderController.adminGetOrderById,
);

orderRouter.patch(
  "/admin/orders/:id",
  authenticate,
  requireRole([USER_ROLES.ADMIN]),
  validate(orderIdParamSchema, "params"),
  validate(updateShippingStatusSchema),
  OrderController.adminUpdateShippingStatus,
);

