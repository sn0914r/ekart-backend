import { type Types } from "mongoose";
import { type ICartItemVariant } from "#db/models/cart.model.js";
import { CartRepository } from "./cart.repository.js";
import { CartMapper } from "./cart.mapper.js";
import { type CartResult } from "./cart.types.js";

export class CartService {
  static async getUserCart(
    userId: string | Types.ObjectId,
  ): Promise<CartResult> {
    const cart = await CartRepository.findCartWithProductDetails(userId);
    if (!cart?.items) return { items: [] };

    return { items: CartMapper.toCartItemDTOs(cart.items) };
  }

  static async addProductToCart(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
    variant: ICartItemVariant = {},
  ): Promise<CartResult> {
    await CartRepository.addProduct(userId, productId, variant);
    return await CartService.getUserCart(userId);
  }

  static async increaseProductQuantity(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<CartResult> {
    await CartRepository.incrementProductQuantity(userId, productId);
    return await CartService.getUserCart(userId);
  }

  static async decreaseProductQuantity(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<CartResult> {
    await CartRepository.decrementProductQuantity(userId, productId);
    return await CartService.getUserCart(userId);
  }

  static async removeProductFromCart(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<CartResult> {
    await CartRepository.removeProduct(userId, productId);
    return await CartService.getUserCart(userId);
  }

  static async clearUserCart(
    userId: string | Types.ObjectId,
  ): Promise<CartResult> {
    await CartRepository.clearCartByUserId(userId);
    return { items: [] };
  }
}
