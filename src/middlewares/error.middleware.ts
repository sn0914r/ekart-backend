import {
  type Request,
  type Response,
  type NextFunction,
  type ErrorRequestHandler,
} from "express";
import { configs } from "#configs/index.js";
import { ERROR_CODES } from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { logger } from "#utils/logger.js";

export const errorHandler: ErrorRequestHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const isProd = configs.node_env === "production";

  if (err?.isJoi) {
    res.status(400).json({
      success: false,
      message: "Validation error",
      errorCode: ERROR_CODES.VALIDATION_ERROR,
      errors: err.details.map((detail: any) => detail.message),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errorCode: err.errorCode,
      errors: err.errors || null,
    });
    return;
  }

  if (err?.name === "CastError") {
    res.status(400).json({
      success: false,
      message: `Mongoose Error: Invalid Object Id: ${err.path}: ${err.value}`,
      errorCode: ERROR_CODES.INVALID_ID,
    });
    return;
  }

  if (err?.name === "JsonWebTokenError") {
    res.status(401).json({
      success: false,
      message: "Invalid token",
      errorCode: ERROR_CODES.INVALID_TOKEN,
    });
    return;
  }

  if (err?.name === "TokenExpiredError") {
    res.status(401).json({
      success: false,
      message: "Token expired",
      errorCode: ERROR_CODES.TOKEN_EXPIRED,
    });
    return;
  }

  logger.error(err?.stack || err);
  res.status(500).json({
    success: false,
    message: "Something went wrong",
    errorCode: ERROR_CODES.INTERNAL_SERVER_ERROR,
    stack: isProd ? undefined : err?.stack,
  });
};
