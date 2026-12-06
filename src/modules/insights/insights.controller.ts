import type { Request, Response } from "express";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { InsightsService } from "./insights.service.js";

export class InsightsController {
  static async adminGetDashboardOverview(
    _req: Request,
    res: Response,
  ): Promise<Response> {
    const overview = await InsightsService.adminGetDashboardOverview();

    return ApiResponse.success(
      res,
      "Dashboard data fetched successfully",
      overview,
    );
  }

  static async adminGetAnalyticsReport(
    _req: Request,
    res: Response,
  ): Promise<Response> {
    const report = await InsightsService.adminGetAnalyticsReport();

    return ApiResponse.success(
      res,
      "Analytics data fetched successfully",
      report,
    );
  }
}
