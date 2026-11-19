import { type Request, type Response } from "express";
import { CartService } from "./cart.service.js";

export class CartController {
  static async getCart(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;
    const cart = await CartService.getUserCart(userId);

    return res.status(200).json({
      success: true,
      data: cart,
      message: "Cart fetched successfully",
    });
  }

  static async addProductToCart(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const { productId, variant } = req.body;

    const cart = await CartService.addProductToCart(userId, productId, variant);

    return res.status(200).json({
      success: true,
      data: cart,
      message: "Item added to cart",
    });
  }

  static async increaseProductQuantity(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const { productId } = req.body;

    const cart = await CartService.increaseProductQuantity(userId, productId);

    return res.status(200).json({
      success: true,
      data: cart,
      message: "Quantity increased successfully",
    });
  }

  static async decreaseProductQuantity(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const { productId } = req.body;

    const cart = await CartService.decreaseProductQuantity(userId, productId);

    return res.status(200).json({
      success: true,
      data: cart,
      message: "Quantity decreased successfully",
    });
  }

  static async removeProductFromCart(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { userId } = req.user!;
    const productId = req.params.id as string;

    const cart = await CartService.removeProductFromCart(userId, productId);

    return res.status(200).json({
      success: true,
      data: cart,
      message: "Item removed successfully",
    });
  }

  static async clearCart(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;

    const cart = await CartService.clearUserCart(userId);

    return res.status(200).json({
      success: true,
      data: cart,
      message: "Cart cleared successfully",
    });
  }
}
