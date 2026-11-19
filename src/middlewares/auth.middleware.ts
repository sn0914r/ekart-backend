import { type Request, type Response, type NextFunction } from "express";
import jwt from "jsonwebtoken";
import { configs } from "#configs/index.js";
import { AppError } from "#errors/AppError.js";
import { logger } from "#utils/logger.js";
import { USER_ROLES, ERROR_CODES } from "#constants/index.js";

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.headers?.authorization?.startsWith("Bearer ")) {
    throw new AppError(
      "Bearer token is missing",
      401,
      ERROR_CODES.UNAUTHORIZED_ERROR,
    );
  }

  const token = req.headers.authorization.split(" ")[1];

  try {
    const decodedToken = jwt.verify(
      token,
      configs.auth_jwt.accessSecret,
    ) as any;
    req.user = decodedToken;
    next();
  } catch (error: any) {
    logger.error(`JWT Verification failed: ${error.message}`);

    throw new AppError(
      error.message === "jwt expired"
        ? "Session expired"
        : "Invalid authentication token",
      401,
      ERROR_CODES.UNAUTHORIZED_ERROR,
    );
  }
};

export const requireRole = (allowedRoles: string[] = []) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      const errorMessage =
        req.user?.role === USER_ROLES.DEMO_ADMIN
          ? "This is a demo account, so edits are disabled to protect the data."
          : "You are not allowed to perform this operation";
      throw new AppError(errorMessage, 403, ERROR_CODES.FORBIDDEN_ERROR);
    }
    next();
  };
};
