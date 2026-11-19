import { CartRepository } from "./cart.repository.js";
import { type Types } from "mongoose";

export interface FormattedCartItem {
  productId: Types.ObjectId | string;
  name?: string;
  price?: number;
  thumbnail: string | null;
  stock: number;
  quantity: number;
  size: string | null;
  color: string | null;
}

export class CartService {
  private static formatCartItems(items: any[] = []): FormattedCartItem[] {
    return items
      .filter((item) => item.productId && typeof item.productId === "object")
      .map((item) => {
        const product = item.productId;

        return {
          productId: product._id,
          name: product.name,
          price: product.price,
          thumbnail: product.images?.[0] || null,
          stock: product.stock ?? 0,
          quantity: item.quantity,
          size: item.variant?.size || null,
          color: product.attributes?.color || null,
        };
      });
  }

  static async getUserCart(
    userId: string | Types.ObjectId,
  ): Promise<{ items: FormattedCartItem[] }> {
    const cart = await CartRepository.findCartWithProductDetails(userId);
    if (!cart?.items) return { items: [] };

    return { items: CartService.formatCartItems(cart.items) };
  }

  static async addProductToCart(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
    variant: any = {},
  ): Promise<{ items: FormattedCartItem[] }> {
    await CartRepository.addProduct(userId, productId, variant);
    return await CartService.getUserCart(userId);
  }

  static async increaseProductQuantity(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<{ items: FormattedCartItem[] }> {
    await CartRepository.incrementProductQuantity(userId, productId);
    return await CartService.getUserCart(userId);
  }

  static async decreaseProductQuantity(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<{ items: FormattedCartItem[] }> {
    await CartRepository.decrementProductQuantity(userId, productId);
    return await CartService.getUserCart(userId);
  }

  static async removeProductFromCart(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<{ items: FormattedCartItem[] }> {
    await CartRepository.removeProduct(userId, productId);
    return await CartService.getUserCart(userId);
  }

  static async clearUserCart(
    userId: string | Types.ObjectId,
  ): Promise<{ items: FormattedCartItem[] }> {
    await CartRepository.clearCartByUserId(userId);
    return { items: [] };
  }
}
