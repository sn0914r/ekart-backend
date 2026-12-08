import { Router } from "express";
import { USER_ROLES } from "#constants/index.js";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { validate } from "#middlewares/validation.middleware.js";
import { WishlistController } from "./wishlist.controller.js";
import {
  addWishlistItemSchema,
  wishlistItemParamSchema,
} from "./wishlist.schema.js";

export const wishlistRouter: Router = Router();

const userAuth = [authenticate, requireRole([USER_ROLES.USER])];

wishlistRouter.get("/wishlist", ...userAuth, WishlistController.getWishlist);

wishlistRouter.post(
  "/wishlist",
  ...userAuth,
  validate(addWishlistItemSchema, "body"),
  WishlistController.addProductToWishlist,
);

wishlistRouter.delete(
  "/wishlist/:productId",
  ...userAuth,
  validate(wishlistItemParamSchema, "params"),
  WishlistController.removeProductFromWishlist,
);

wishlistRouter.delete(
  "/wishlist",
  ...userAuth,
  WishlistController.clearWishlist,
);
