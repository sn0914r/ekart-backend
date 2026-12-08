import { type CookieOptions, type Request, type Response } from "express";
import { configs } from "#configs/index.js";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { AuthService } from "./auth.service.js";

const REFRESH_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: configs.node_env === "production",
  sameSite: configs.node_env === "production" ? "none" : "lax",
};

export class AuthController {
  static async register(req: Request, res: Response): Promise<Response> {
    const { name, email, password } = req.body;
    const { accessToken, refreshToken, userId } =
      await AuthService.registerUser(name, email, password);

    res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

    return ApiResponse.created(res, "Account created successfully", {
      user: { userId, name, email },
      accessToken,
    });
  }

  static async login(req: Request, res: Response): Promise<Response> {
    const { email, password } = req.body;
    const { accessToken, refreshToken, userId, name } =
      await AuthService.loginUser(email, password);

    res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

    return ApiResponse.success(res, "Login successful", {
      user: { userId, name, email },
      accessToken,
    });
  }

  static async refresh(req: Request, res: Response): Promise<Response> {
    const refreshTokenString = req.cookies?.refreshToken;
    const { accessToken, refreshToken: newRefreshToken } =
      await AuthService.refreshAccessToken(refreshTokenString);

    res.cookie("refreshToken", newRefreshToken, REFRESH_COOKIE_OPTIONS);

    return ApiResponse.success(res, "Token refreshed successfully", {
      accessToken,
    });
  }

  static async logout(req: Request, res: Response): Promise<Response> {
    const refreshToken = req.cookies?.refreshToken;
    await AuthService.logoutUser(refreshToken);

    res.clearCookie("refreshToken", REFRESH_COOKIE_OPTIONS);
    return ApiResponse.success(res, "User logged out successfully");
  }

  static async forgotPassword(req: Request, res: Response): Promise<Response> {
    const { email } = req.body;
    await AuthService.forgotPassword(email);

    return ApiResponse.success(res, `Password reset link is sent to ${email}`);
  }

  static async resetPassword(req: Request, res: Response): Promise<Response> {
    const token = req.query.token as string;
    const { newPassword } = req.body;
    await AuthService.resetPassword(token, newPassword);

    return ApiResponse.success(
      res,
      "Password reset successful. Please login with your new password",
    );
  }
}
