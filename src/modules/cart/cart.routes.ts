import { Router } from "express";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { validate } from "#middlewares/validation.middleware.js";
import { USER_ROLES } from "#constants/index.js";
import { CartController } from "./cart.controller.js";
import {
  addToCartSchema,
  cartItemProductIdSchema,
  removeCartItemParamSchema,
} from "./cart.schema.js";

export const cartRouter: Router = Router();

const userAuth = [authenticate, requireRole([USER_ROLES.USER])];

cartRouter.get("/cart", ...userAuth, CartController.getCart);

cartRouter.post(
  "/cart/add",
  ...userAuth,
  validate(addToCartSchema),
  CartController.addProductToCart,
);

cartRouter.patch(
  "/cart/increase",
  ...userAuth,
  validate(cartItemProductIdSchema),
  CartController.increaseProductQuantity,
);

cartRouter.patch(
  "/cart/decrease",
  ...userAuth,
  validate(cartItemProductIdSchema),
  CartController.decreaseProductQuantity,
);

cartRouter.delete(
  "/cart/remove/:id",
  ...userAuth,
  validate(removeCartItemParamSchema, "params"),
  CartController.removeProductFromCart,
);

cartRouter.delete("/cart/clear", ...userAuth, CartController.clearCart);
