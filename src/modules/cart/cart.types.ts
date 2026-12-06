import { type Types } from "mongoose";
import { type ICart, type ICartItemVariant } from "#db/models/cart.model.js";

export type CartWithId = ICart & { _id: Types.ObjectId };

export interface PopulatedCartProduct {
  _id: Types.ObjectId | string;
  name: string;
  images?: string[];
  price: number;
  stock?: number;
  attributes?: {
    color?: string;
    [key: string]: unknown;
  };
}

export interface PopulatedCartItem {
  productId: PopulatedCartProduct | Types.ObjectId | string;
  quantity: number;
  variant?: ICartItemVariant;
}

export interface PopulatedCartDoc {
  _id?: Types.ObjectId;
  userId: Types.ObjectId | string;
  items: PopulatedCartItem[];
}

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

export interface CartResult {
  items: FormattedCartItem[];
}
