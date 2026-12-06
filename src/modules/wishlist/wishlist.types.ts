import { type Types } from "mongoose";

export interface FormattedWishlistItem {
  productId: Types.ObjectId | string;
  name?: string;
  price?: number;
  thumbnail: string | null;
}
