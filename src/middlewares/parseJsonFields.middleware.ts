import { type Request, type Response, type NextFunction } from "express";
import { AppError } from "#errors/AppError.js";
import { ERROR_CODES } from "#constants/errorCodes.js";

/**
 * Parses a JSON text string sent inside multipart form data into a real object.
 */
export const parseJsonFields =
  (field: string) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    let data = req.body[field];

    if (!data)
      throw new AppError(
        `${field} field not found`,
        400,
        ERROR_CODES.VALIDATION_ERROR,
      );
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        throw new AppError(
          `${field} contains invalid JSON`,
          400,
          ERROR_CODES.VALIDATION_ERROR,
        );
      }
    }

    if (typeof data !== "object")
      throw new AppError(
        `${field} must be JSON object`,
        400,
        ERROR_CODES.VALIDATION_ERROR,
      );

    req.body = data;
    next();
  };
