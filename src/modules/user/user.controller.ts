import { type Request, type Response } from "express";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { getIdParam } from "#utils/param.util.js";
import { UserCustomerService } from "./user-customer.service.js";
import { UserAdminService } from "./user-admin.service.js";

export class UserController {
  static async getMyProfile(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;
    const profile = await UserCustomerService.getMyProfile(userId);

    return ApiResponse.success(
      res,
      "User profile fetched successfully",
      profile,
    );
  }

  static async updateMyProfile(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;
    const updates = req.body;
    const updatedProfile = await UserCustomerService.updateMyProfile(
      userId,
      updates,
    );

    return ApiResponse.success(
      res,
      "User profile updated successfully",
      updatedProfile,
    );
  }

  static async adminGetUsersList(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { users, pagination } = await UserAdminService.adminGetUsersList(
      req.query,
    );

    return ApiResponse.paginated(
      res,
      "Users fetched successfully",
      users,
      pagination,
    );
  }

  static async adminGetUserOverview(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);
    const userDetails = await UserAdminService.adminGetUserOverview(id);

    return ApiResponse.success(
      res,
      "User fetched successfully",
      userDetails,
    );
  }

  static async adminUpdateUser(req: Request, res: Response): Promise<Response> {
    const id = getIdParam(req);
    const updates = req.body;
    const currentAdminId = req.user!.userId;

    const updatedUser = await UserAdminService.adminUpdateUser(
      id,
      updates,
      currentAdminId,
    );

    return ApiResponse.success(
      res,
      "User updated successfully",
      updatedUser,
    );
  }
}
