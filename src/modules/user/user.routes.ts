import { Router } from "express";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { validate } from "#middlewares/validation.middleware.js";
import { USER_ROLES } from "#constants/index.js";
import { UserController } from "./user.controller.js";
import {
  adminUpdateUserSchema,
  adminUserQuerySchema,
  updateProfileSchema,
  userIdParamSchema,
} from "./user.schema.js";

export const userRouter: Router = Router();

const validateUserId = validate(userIdParamSchema, "params");
const adminReadOnly = requireRole([USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]);
const adminWriteOnly = requireRole([USER_ROLES.ADMIN]);

userRouter.get("/users/me", authenticate, UserController.getMyProfile);

userRouter.patch(
  "/users/me",
  authenticate,
  validate(updateProfileSchema),
  UserController.updateMyProfile,
);

userRouter.get(
  "/admin/users",
  authenticate,
  adminReadOnly,
  validate(adminUserQuerySchema, "query"),
  UserController.adminGetUsersList,
);

userRouter.get(
  "/admin/users/:id",
  authenticate,
  adminReadOnly,
  validateUserId,
  UserController.adminGetUserOverview,
);

userRouter.patch(
  "/admin/users/:id",
  authenticate,
  adminWriteOnly,
  validateUserId,
  validate(adminUpdateUserSchema, "body"),
  UserController.adminUpdateUser,
);
