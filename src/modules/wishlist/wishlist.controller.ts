import type { Request, Response } from "express";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { getIdParam } from "#utils/param.util.js";
import { WishlistService } from "./wishlist.service.js";

export class WishlistController {
  static async getWishlist(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;

    const wishlist = await WishlistService.getUserWishlist(userId);

    return ApiResponse.success(res, "Wishlist fetched successfully", wishlist);
  }

  static async addProductToWishlist(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const { productId } = req.body;

    const result = await WishlistService.addProductToWishlist(
      userId,
      productId,
    );

    return ApiResponse.created(
      res,
      "Product added to wishlist successfully",
      result,
    );
  }

  static async removeProductFromWishlist(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const productId = getIdParam(req, "productId");

    await WishlistService.removeProductFromWishlist(userId, productId);

    return ApiResponse.success(
      res,
      "Product removed from wishlist successfully",
    );
  }

  static async clearWishlist(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;

    await WishlistService.clearUserWishlist(userId);

    return ApiResponse.success(res, "Wishlist cleared successfully");
  }
}
