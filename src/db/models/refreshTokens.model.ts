import { Schema, model, type Document, type Types } from "mongoose";

export interface IRefreshToken {
  userId: Types.ObjectId;
  hashedToken: string;
  expiresAt: Date;
  createdAt?: Date;
}

export type RefreshTokenDocument = IRefreshToken & Document;

const RefreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    hashedToken: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      index: { expires: "0s" },
      required: true,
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

export const RefreshTokenModel = model<IRefreshToken>(
  "RefreshTokens",
  RefreshTokenSchema,
);

export default RefreshTokenModel;
