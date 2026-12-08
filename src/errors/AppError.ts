import { type ErrorCode } from "#constants/index.js";

export class AppError extends Error {
  public statusCode: number;
  public errorCode: ErrorCode | string;
  public errors: unknown;

  constructor(
    message: string,
    statusCode: number,
    errorCode: ErrorCode | string,
    errors: unknown = null,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.errors = errors;

    Object.setPrototypeOf(this, AppError.prototype);
  }
}
