import { type Request, type Response, type NextFunction } from "express";
import { type Schema } from "joi";
import { AppError } from "#errors/AppError.js";
import { ERROR_CODES } from "#constants/errorCodes.js";

export type ValidationSegment = "body" | "query" | "params" | "cookies";

export const validate =
  (schema: Schema, segment: ValidationSegment = "body") =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const validateData = (req as any)[segment];

    const { error, value } = schema.validate(validateData, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) throw error;

    Object.defineProperty(req, segment, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    next();
  };

export const validateFile = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) {
    throw new AppError("file not uploaded", 400, ERROR_CODES.VALIDATION_ERROR);
  }

  next();
};

export const validateFiles = validateFile;
