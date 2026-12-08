import { type Request, type Response } from "express";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { getIdParam } from "#utils/param.util.js";
import { CartService } from "./cart.service.js";

export class CartController {
  static async getCart(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;
    const cart = await CartService.getUserCart(userId);

    return ApiResponse.success(res, "Cart fetched successfully", cart);
  }

  static async addProductToCart(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const { productId, variant } = req.body;

    const cart = await CartService.addProductToCart(userId, productId, variant);

    return ApiResponse.success(res, "Product added to cart successfully", cart);
  }

  static async increaseProductQuantity(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const { productId } = req.body;

    const cart = await CartService.increaseProductQuantity(userId, productId);

    return ApiResponse.success(res, "Quantity increased successfully", cart);
  }

  static async decreaseProductQuantity(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const { productId } = req.body;

    const cart = await CartService.decreaseProductQuantity(userId, productId);

    return ApiResponse.success(res, "Quantity decreased successfully", cart);
  }

  static async removeProductFromCart(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const id = getIdParam(req);

    const cart = await CartService.removeProductFromCart(userId, id);

    return ApiResponse.success(
      res,
      "Product removed from cart successfully",
      cart,
    );
  }

  static async clearCart(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;

    const cart = await CartService.clearUserCart(userId);

    return ApiResponse.success(res, "Cart cleared successfully", cart);
  }
}
