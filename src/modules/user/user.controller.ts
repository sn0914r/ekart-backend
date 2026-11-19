import { type Request, type Response } from "express";
import { UserService } from "./user.service.js";

export class UserController {
  static async getMyProfile(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;
    const profile = await UserService.getMyProfile(userId);

    return res.status(200).json({
      success: true,
      message: "User profile fetched successfully",
      data: profile,
    });
  }

  static async updateMyProfile(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;
    const updates = req.body;
    const updatedProfile = await UserService.updateMyProfile(userId, updates);

    return res.status(200).json({
      success: true,
      message: "User profile updated successfully",
      data: updatedProfile,
    });
  }

  static async adminGetUsersList(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { users, pagination } = await UserService.adminGetUsersList(
      req.query,
    );

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      data: users,
      pagination,
    });
  }

  static async adminGetUserOverview(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = req.params.id as string;
    const userDetails = await UserService.adminGetUserOverview(id);

    return res.status(200).json({
      success: true,
      message: "User fetched successfully",
      data: userDetails,
    });
  }

  static async adminUpdateUser(req: Request, res: Response): Promise<Response> {
    const id = req.params.id as string;
    const updates = req.body;
    const currentAdminId = req.user!.userId;

    const updatedUser = await UserService.adminUpdateUser(
      id,
      updates,
      currentAdminId,
    );

    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: updatedUser,
    });
  }
}
