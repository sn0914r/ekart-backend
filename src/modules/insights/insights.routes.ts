import { Router } from "express";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { USER_ROLES } from "#constants/index.js";
import { InsightsController } from "./insights.controller.js";

export const insightsRouter = Router();

insightsRouter.get(
  "/admin/dashboard",
  authenticate,
  requireRole([USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]),
  InsightsController.adminGetDashboard,
);

insightsRouter.get(
  "/admin/analytics",
  authenticate,
  requireRole([USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]),
  InsightsController.adminGetAnalytics,
);

