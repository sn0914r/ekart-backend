import { Router } from "express";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { validate } from "#middlewares/validation.middleware.js";
import { USER_ROLES } from "#constants/index.js";
import { CartController } from "./cart.controller.js";
import {
  AddToCartSchema,
  CartItemProductIdSchema,
  RemoveCartItemParamSchema,
} from "./cart.schema.js";

export const cartRouter: Router = Router();

cartRouter.get(
  "/cart",
  authenticate,
  requireRole([USER_ROLES.USER]),
  CartController.getCart,
);

cartRouter.post(
  "/cart/add",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(AddToCartSchema),
  CartController.addProductToCart,
);

cartRouter.patch(
  "/cart/increase",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(CartItemProductIdSchema),
  CartController.increaseProductQuantity,
);

cartRouter.patch(
  "/cart/decrease",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(CartItemProductIdSchema),
  CartController.decreaseProductQuantity,
);

cartRouter.delete(
  "/cart/remove/:id",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(RemoveCartItemParamSchema, "params"),
  CartController.removeProductFromCart,
);

cartRouter.delete(
  "/cart/clear",
  authenticate,
  requireRole([USER_ROLES.USER]),
  CartController.clearCart,
);
