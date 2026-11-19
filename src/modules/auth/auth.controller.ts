import { type Request, type Response } from "express";
import { configs } from "#configs/index.js";
import { AuthService } from "./auth.service.js";

export class AuthController {
  static async register(req: Request, res: Response): Promise<Response> {
    const { name, email, password } = req.body;
    const { accessToken, refreshToken, userId } =
      await AuthService.registerUser(name, email, password);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: configs.node_env === "production",
      sameSite: configs.node_env === "production" ? "none" : "lax",
    });

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: {
        user: { userId, name, email },
        accessToken,
      },
    });
  }

  static async login(req: Request, res: Response): Promise<Response> {
    const { email, password } = req.body;
    const { accessToken, refreshToken, userId, name } =
      await AuthService.loginUser(email, password);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: configs.node_env === "production",
      sameSite: configs.node_env === "production" ? "none" : "lax",
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: { userId, name, email },
        accessToken,
      },
    });
  }

  static async refresh(req: Request, res: Response): Promise<Response> {
    const refreshTokenString = req.cookies?.refreshToken;
    const { accessToken, refreshToken: newRefreshToken } =
      await AuthService.refreshAccessToken(refreshTokenString);

    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: configs.node_env === "production",
      sameSite: configs.node_env === "production" ? "none" : "lax",
    });

    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      data: { accessToken },
    });
  }

  static async logout(req: Request, res: Response): Promise<Response> {
    const refreshToken = req.cookies?.refreshToken;
    await AuthService.logoutUser(refreshToken);

    res.clearCookie("refreshToken");
    return res.status(200).json({
      success: true,
      message: "User logged out successfully",
    });
  }

  static async forgotPassword(req: Request, res: Response): Promise<Response> {
    const { email } = req.body;
    await AuthService.forgotPassword(email);

    return res.status(200).json({
      success: true,
      message: `Password reset link is sent to ${email}`,
    });
  }

  static async resetPassword(req: Request, res: Response): Promise<Response> {
    const token = req.query.token as string;
    const { newPassword } = req.body;
    await AuthService.resetPassword(token, newPassword);

    return res.status(200).json({
      success: true,
      message: "Password Reset successfull, Please Login with new Password",
    });
  }
}
