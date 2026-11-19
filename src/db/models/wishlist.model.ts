import { Schema, model, type Document, type Types } from "mongoose";

export interface IWishlistItem {
  productId: Types.ObjectId;
  addedAt?: Date;
}

export interface IWishlist {
  userId: Types.ObjectId;
  items: IWishlistItem[];
  createdAt?: Date;
}

export type WishlistDocument = IWishlist & Document;

const WishlistItemSchema = new Schema<IWishlistItem>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "products",
      required: true,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const WishlistSchema = new Schema<IWishlist>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
      unique: true,
    },
    items: {
      type: [WishlistItemSchema],
      default: [],
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
    versionKey: false,
  },
);

export const WishlistModel = model<IWishlist>("Wishlist", WishlistSchema);
export default WishlistModel;
