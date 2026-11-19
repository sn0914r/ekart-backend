import WishlistModel, { type IWishlist } from "#db/models/wishlist.model.js";
import { type Types } from "mongoose";

export class WishlistRepository {
  static async findWishlistByUserId(
    userId: string | Types.ObjectId,
  ): Promise<(IWishlist & { _id: Types.ObjectId }) | null> {
    return await WishlistModel.findOne({ userId }).lean();
  }

  static async findWishlistWithProductDetails(
    userId: string | Types.ObjectId,
  ): Promise<any> {
    return await WishlistModel.findOne({ userId })
      .populate("items.productId", "name price images attributes")
      .lean();
  }

  static async isProductInWishlist(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<boolean> {
    const exists = await WishlistModel.exists({
      userId,
      "items.productId": productId,
    });
    return Boolean(exists);
  }

  static async addProduct(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<any> {
    return await WishlistModel.findOneAndUpdate(
      { userId },
      {
        $setOnInsert: { userId },
        $push: { items: { productId, addedAt: new Date() } },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();
  }

  static async removeProduct(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<any> {
    return await WishlistModel.findOneAndUpdate(
      { userId },
      { $pull: { items: { productId } } },
      { returnDocument: "after" },
    ).lean();
  }

  static async clearWishlistByUserId(
    userId: string | Types.ObjectId,
  ): Promise<boolean> {
    const result = await WishlistModel.deleteOne({ userId });
    return result.deletedCount > 0;
  }
}

