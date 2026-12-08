import UserModel, { type IUser } from "#db/models/user.model.js";
import RefreshTokenModel, {
  type IRefreshToken,
} from "#db/models/refreshTokens.model.js";
import { Types } from "mongoose";

export class AuthRepository {
  /**
   * Generates a new session ID for refresh tokens.
   */
  static generateSessionId(): Types.ObjectId {
    return new Types.ObjectId();
  }

  static async findUserByEmail(
    email: string,
  ): Promise<(IUser & { _id: Types.ObjectId }) | null> {
    return await UserModel.findOne({ email }).lean();
  }

  static async findUserById(
    userId: string | Types.ObjectId,
  ): Promise<(IUser & { _id: Types.ObjectId }) | null> {
    return await UserModel.findById(userId).lean();
  }

  static async createNewUser(
    userData: Partial<IUser>,
  ): Promise<IUser & { _id: Types.ObjectId }> {
    const user = await UserModel.create(userData);
    return user.toObject();
  }

  static async updateUserPasswordById(
    userId: string | Types.ObjectId,
    hashedPassword: string,
  ): Promise<(IUser & { _id: Types.ObjectId }) | null> {
    return await UserModel.findByIdAndUpdate(
      userId,
      { password: hashedPassword },
      { returnDocument: "after" },
    ).lean();
  }

  static async createRefreshTokenSession(sessionData: {
    _id?: Types.ObjectId;
    userId: string | Types.ObjectId;
    hashedToken: string;
    expiresAt: Date;
  }): Promise<IRefreshToken & { _id: Types.ObjectId }> {
    const session = await RefreshTokenModel.create(sessionData);
    return session.toObject();
  }

  static async findRefreshTokenSessionById(
    sessionId: string | Types.ObjectId,
  ): Promise<(IRefreshToken & { _id: Types.ObjectId }) | null> {
    return await RefreshTokenModel.findById(sessionId).lean();
  }

  static async updateRefreshTokenSession(
    sessionId: string | Types.ObjectId,
    updateData: { hashedToken: string; expiresAt?: Date },
  ): Promise<(IRefreshToken & { _id: Types.ObjectId }) | null> {
    return await RefreshTokenModel.findByIdAndUpdate(sessionId, updateData, {
      returnDocument: "after",
    }).lean();
  }

  static async deleteRefreshTokenSessionById(
    sessionId: string | Types.ObjectId,
  ): Promise<(IRefreshToken & { _id: Types.ObjectId }) | null> {
    return await RefreshTokenModel.findByIdAndDelete(sessionId).lean();
  }

  static async deleteAllSessionsByUserId(
    userId: string | Types.ObjectId,
  ): Promise<number> {
    const result = await RefreshTokenModel.deleteMany({ userId });
    return result.deletedCount || 0;
  }
}
