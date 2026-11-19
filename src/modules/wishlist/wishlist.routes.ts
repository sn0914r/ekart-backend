import { Router } from "express";
import { USER_ROLES } from "#constants/index.js";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { validate } from "#middlewares/validation.middleware.js";
import { WishlistController } from "./wishlist.controller.js";
import {
  addWishlistItemSchema,
  wishlistItemParamSchema,
} from "./wishlist.schemas.js";

export const wishlistRouter = Router();

wishlistRouter.get(
  "/wishlist",
  authenticate,
  requireRole([USER_ROLES.USER]),
  WishlistController.getWishlist,
);

wishlistRouter.post(
  "/wishlist",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(addWishlistItemSchema, "body"),
  WishlistController.addProductToWishlist,
);

wishlistRouter.delete(
  "/wishlist/:productId",
  authenticate,
  requireRole([USER_ROLES.USER]),
  validate(wishlistItemParamSchema, "params"),
  WishlistController.removeProductFromWishlist,
);

wishlistRouter.delete(
  "/wishlist",
  authenticate,
  requireRole([USER_ROLES.USER]),
  WishlistController.clearWishlist,
);

