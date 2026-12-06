import { Router } from "express";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { USER_ROLES } from "#constants/index.js";
import { InsightsController } from "./insights.controller.js";

export const insightsRouter: Router = Router();

const adminReadOnly = [
  authenticate,
  requireRole([USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]),
];

insightsRouter.get(
  "/admin/dashboard",
  ...adminReadOnly,
  InsightsController.adminGetDashboardOverview,
);
insightsRouter.get(
  "/admin/analytics",
  ...adminReadOnly,
  InsightsController.adminGetAnalyticsReport,
);
