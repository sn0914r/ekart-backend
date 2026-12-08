import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { type Types } from "mongoose";
import { configs } from "#configs/index.js";
import { AppError } from "#errors/AppError.js";
import { ERROR_CODES } from "#constants/index.js";
import { redisClient } from "#clients/redis.js";
import { emailQueue } from "#queues/email.queue.js";
import { type IUser } from "#db/models/user.model.js";
import { timingSafeCompare } from "#utils/crypto.util.js";
import { AuthRepository } from "./auth.repository.js";
import {
  type AccessTokenPayload,
  type RefreshTokenPayload,
  type AuthTokensResult,
  type RegisterResult,
  type LoginResult,
} from "./auth.types.js";

const BCRYPT_SALT_ROUNDS = 10;
const PASSWORD_RESET_EXPIRY_SECONDS = 900;

/**
 * Handles user login, registration, token refresh, and password reset.
 */
export class AuthService {
  /**
   * Creates a short-lived access token for API requests.
   */
  private static generateAccessToken(payload: AccessTokenPayload): string {
    const options: SignOptions = {};
    if (configs.auth_jwt.accessTokenExpireTime) {
      options.expiresIn = configs.auth_jwt
        .accessTokenExpireTime as SignOptions["expiresIn"];
    }
    return jwt.sign(payload, configs.auth_jwt.accessSecret, options);
  }

  /**
   * Creates a refresh token used to get new access tokens later.
   */
  private static generateRefreshToken(payload: RefreshTokenPayload): string {
    const rawExpiry = configs.auth_jwt.refreshTokenExpireTime || "7d";
    // NOTE: If unit is missing (e.g. "7"), treat as days ("7d") so token does not expire in milliseconds.
    const expiresIn = /^\d+$/.test(rawExpiry) ? `${rawExpiry}d` : rawExpiry;

    return jwt.sign(payload, configs.auth_jwt.refreshSecret, {
      expiresIn: expiresIn as SignOptions["expiresIn"],
    });
  }

  /**
   * Hashes the token so we never save raw tokens in the database.
   */
  private static hashToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  /**
   * Compares two hashes safely so hackers cannot guess characters by measuring response time.
   */
  private static safeCompareTokenHashes(
    computedHash: string,
    storedHash: string,
  ): boolean {
    return timingSafeCompare(computedHash, storedHash);
  }

  /**
   * Saves the refresh token in the database and returns both tokens.
   */
  private static async createSessionAndTokens(
    user: IUser & { _id: Types.ObjectId },
  ): Promise<AuthTokensResult> {
    const sessionId = AuthRepository.generateSessionId();

    const refreshToken = AuthService.generateRefreshToken({
      sessionId,
      userId: user._id,
    });

    const accessToken = AuthService.generateAccessToken({
      userId: user._id,
      role: user.role,
      name: user.name,
      email: user.email,
    });

    const hashedRefreshToken = AuthService.hashToken(refreshToken);

    const expireDays =
      parseInt(String(configs.auth_jwt.refreshTokenExpireTime || "7"), 10) || 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expireDays);

    await AuthRepository.createRefreshTokenSession({
      _id: sessionId,
      userId: user._id,
      hashedToken: hashedRefreshToken,
      expiresAt,
    });

    return { accessToken, refreshToken };
  }

  /**
   * Creates a new user, makes their login tokens, and sends a welcome email.
   */
  static async registerUser(
    name: string,
    email: string,
    password: string,
  ): Promise<RegisterResult> {
    const existingUser = await AuthRepository.findUserByEmail(email);

    if (existingUser) {
      throw new AppError(
        "Email already exists",
        409,
        ERROR_CODES.CONFLICT_ERROR,
      );
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const newUser = await AuthRepository.createNewUser({
      name,
      email,
      password: hashedPassword,
    });

    const { accessToken, refreshToken } =
      await AuthService.createSessionAndTokens(newUser);

    await emailQueue.add("welcome-email", {
      template: "welcome-email",
      to: email,
      subject: "Welcome to eKart!",
      payload: { name: newUser.name },
    });

    return { accessToken, refreshToken, userId: newUser._id };
  }

  /**
   * Checks the user password and account status, then logs them in.
   */
  static async loginUser(
    email: string,
    password: string,
  ): Promise<LoginResult> {
    const user = await AuthRepository.findUserByEmail(email);
    if (!user) {
      throw new AppError("User not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    if (user.isDeleted || !user.isActive) {
      throw new AppError(
        "Your account has been deactivated. Please contact support.",
        403,
        ERROR_CODES.FORBIDDEN_ERROR,
      );
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      throw new AppError(
        "Incorrect password",
        401,
        ERROR_CODES.UNAUTHORIZED_ERROR,
      );
    }

    const { accessToken, refreshToken } =
      await AuthService.createSessionAndTokens(user);

    return { accessToken, refreshToken, userId: user._id, name: user.name };
  }

  /**
   * Checks the old refresh token and gives the user a fresh pair of tokens.
   */
  static async refreshAccessToken(
    refreshTokenString: string,
  ): Promise<AuthTokensResult> {
    if (!refreshTokenString) {
      throw new AppError(
        "Refresh token missing",
        401,
        ERROR_CODES.UNAUTHORIZED_ERROR,
      );
    }

    const decoded = jwt.verify(
      refreshTokenString,
      configs.auth_jwt.refreshSecret,
    ) as { sessionId: string; userId: string };

    const sessionId = decoded.sessionId;

    const session = await AuthRepository.findRefreshTokenSessionById(sessionId);

    if (!session) {
      throw new AppError(
        "Session expired. Please login again",
        401,
        ERROR_CODES.UNAUTHORIZED_ERROR,
      );
    }

    const generatedHash = AuthService.hashToken(refreshTokenString);

    if (
      !AuthService.safeCompareTokenHashes(generatedHash, session.hashedToken)
    ) {
      throw new AppError(
        "Invalid refresh token",
        401,
        ERROR_CODES.UNAUTHORIZED_ERROR,
      );
    }

    const user = await AuthRepository.findUserById(decoded.userId);

    if (!user || user.isDeleted || !user.isActive) {
      throw new AppError(
        "Your account is inactive or not found",
        401,
        ERROR_CODES.UNAUTHORIZED_ERROR,
      );
    }

    const newRefreshToken = AuthService.generateRefreshToken({
      sessionId: session._id,
      userId: user._id,
    });

    const hashedNewRefreshToken = AuthService.hashToken(newRefreshToken);

    await AuthRepository.updateRefreshTokenSession(sessionId, {
      hashedToken: hashedNewRefreshToken,
    });

    const accessToken = AuthService.generateAccessToken({
      userId: user._id,
      role: user.role,
      name: user.name,
      email: user.email,
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  /**
   * Deletes the refresh token from the database when the user logs out.
   */
  static async logoutUser(refreshTokenString?: string): Promise<void> {
    if (!refreshTokenString) return;

    try {
      const decoded = jwt.verify(
        refreshTokenString,
        configs.auth_jwt.refreshSecret,
        { ignoreExpiration: true },
      ) as { sessionId?: string };

      const sessionId = decoded?.sessionId;

      if (sessionId) {
        await AuthRepository.deleteRefreshTokenSessionById(sessionId);
      }
    } catch {
      // Ignore errors if the token is already expired or corrupted.
    }
  }

  /**
   * Creates a temporary reset link, saves it in Redis for 15 minutes, and emails it.
   */
  static async forgotPassword(email: string): Promise<void> {
    const user = await AuthRepository.findUserByEmail(email);
    /**
     * NOTE: Return silently so attackers cannot guess which emails are registered.
     */
    if (!user) return;

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = AuthService.hashToken(rawToken);

    const key = `password-reset-user:${tokenHash}`;
    await redisClient.setex(
      key,
      PASSWORD_RESET_EXPIRY_SECONDS,
      user._id.toString(),
    );

    await emailQueue.add("password-reset-mail", {
      template: "password-reset",
      to: email,
      subject: "Reset your password",
      payload: {
        resetLink: `${configs.frontendOrigin}/reset-password?token=${rawToken}`,
        name: user.name,
        expiresIn: "15 minutes",
      },
    });
  }

  /**
   * Checks the reset token, saves the new password, and logs out old devices.
   */
  static async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<void> {
    if (!token) {
      throw new AppError(
        "Token is required",
        400,
        ERROR_CODES.BAD_REQUEST_ERROR,
      );
    }

    const tokenHash = AuthService.hashToken(token);

    const key = `password-reset-user:${tokenHash}`;
    const userId = await redisClient.get(key);

    if (!userId) {
      throw new AppError(
        "Token expired or Invalid Token",
        400,
        ERROR_CODES.TOKEN_EXPIRED,
      );
    }

    await redisClient.del(key);

    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);

    await AuthRepository.updateUserPasswordById(userId, hashedPassword);

    /**
     * NOTE: Log out all old devices so stolen tokens cannot be used.
     */
    await AuthRepository.deleteAllSessionsByUserId(userId);
  }
}
