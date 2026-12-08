import { Schema, model, type Document } from "mongoose";
import { PRODUCT_CATEGORIES, type ProductCategory } from "#constants/index.js";

export interface IProductAttributes {
  color?: string;
  size?: string[];
}

export interface IProduct {
  name: string;
  price: number;
  stock: number;
  isActive: boolean;
  category: ProductCategory;
  images: string[];
  description?: string;
  attributes?: IProductAttributes;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProductDocument = IProduct & Document;

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true },
    price: { type: Number, min: 0, required: true },
    stock: { type: Number, min: 0, required: true },
    isActive: { type: Boolean, default: true },
    category: {
      type: String,
      enum: Object.values(PRODUCT_CATEGORIES),
      required: true,
    },
    images: { type: [String], default: [] },
    description: { type: String },
    attributes: {
      color: { type: String },
      size: { type: [String], default: [] },
    },
  },
  { timestamps: true, versionKey: false },
);

export const ProductModel = model<IProduct>("products", ProductSchema);
export default ProductModel;
