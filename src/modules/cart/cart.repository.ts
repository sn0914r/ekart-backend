import CartModel, {
  type ICart,
  type ICartItem,
} from "#db/models/cart.model.js";
import { type Types } from "mongoose";

export class CartRepository {
  static async findCartByUserId(
    userId: string | Types.ObjectId,
  ): Promise<(ICart & { _id: Types.ObjectId }) | null> {
    return await CartModel.findOne({ userId }).lean();
  }

  static async findCartWithProductDetails(
    userId: string | Types.ObjectId,
  ): Promise<any> {
    return await CartModel.findOne({ userId }, { items: 1 })
      .populate("items.productId", "name images price stock attributes")
      .lean();
  }

  static async findCartItem(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<ICartItem | null> {
    const cart = await CartModel.findOne(
      { userId, "items.productId": productId },
      { "items.$": 1 },
    ).lean();

    return cart?.items?.[0] || null;
  }

  static async addProduct(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
    variant: any = {},
  ): Promise<any> {
    const existingItem = await CartRepository.findCartItem(userId, productId);

    if (existingItem) {
      return await CartModel.findOneAndUpdate(
        { userId, "items.productId": productId },
        { $inc: { "items.$.quantity": 1 } },
        { returnDocument: "after" },
      ).lean();
    }

    return await CartModel.findOneAndUpdate(
      { userId },
      {
        $setOnInsert: { userId },
        $push: { items: { productId, variant, quantity: 1 } },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();
  }

  static async incrementProductQuantity(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<any> {
    return await CartModel.findOneAndUpdate(
      { userId, "items.productId": productId },
      { $inc: { "items.$.quantity": 1 } },
      { returnDocument: "after" },
    ).lean();
  }

  static async decrementProductQuantity(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<any> {
    const cart: any = await CartModel.findOneAndUpdate(
      { userId, "items.productId": productId },
      { $inc: { "items.$.quantity": -1 } },
      { returnDocument: "after" },
    ).lean();

    // If quantity dropped to 0 or below, remove item from cart
    const updatedItem = cart?.items?.find(
      (item: any) => item.productId.toString() === productId.toString(),
    );

    if (updatedItem && updatedItem.quantity <= 0) {
      return await CartRepository.removeProduct(userId, productId);
    }

    return cart;
  }

  static async removeProduct(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<any> {
    return await CartModel.findOneAndUpdate(
      { userId },
      { $pull: { items: { productId } } },
      { returnDocument: "after" },
    ).lean();
  }

  static async clearCartByUserId(
    userId: string | Types.ObjectId,
  ): Promise<any> {
    return await CartModel.findOneAndUpdate(
      { userId },
      { $set: { items: [] } },
      { returnDocument: "after" },
    ).lean();
  }
}
