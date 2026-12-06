import { type Types } from "mongoose";

export interface AccessTokenPayload {
  userId: string | Types.ObjectId;
  role: string;
  name?: string;
  email: string;
}

export interface RefreshTokenPayload {
  sessionId: string | Types.ObjectId;
  userId: string | Types.ObjectId;
}

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterResult extends AuthTokensResult {
  userId: Types.ObjectId;
}

export interface LoginResult extends AuthTokensResult {
  userId: Types.ObjectId;
  name?: string;
}
