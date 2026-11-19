import { Schema, model, type Document, type Types } from "mongoose";

export interface ICartItemVariant {
  size?: string;
}

export interface ICartItem {
  productId: Types.ObjectId;
  quantity: number;
  variant?: ICartItemVariant;
}

export interface ICart {
  userId: Types.ObjectId;
  items: ICartItem[];
}

export type CartDocument = ICart & Document;

const CartItemSchema = new Schema<ICartItem>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "products",
      required: true,
    },
    quantity: {
      type: Number,
      default: 1,
    },
    variant: {
      size: { type: String },
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const CartSchema = new Schema<ICart>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
      unique: true,
    },
    items: {
      type: [CartItemSchema],
      default: [],
    },
  },
  {
    versionKey: false,
    timestamps: false,
  },
);

export const CartModel = model<ICart>("cart", CartSchema);
export default CartModel;
