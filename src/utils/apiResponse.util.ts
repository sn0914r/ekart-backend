import { type Response } from "express";

export interface ApiResponseEnvelope<T = unknown, P = unknown> {
  success: boolean;
  message: string;
  data?: T;
  pagination?: P;
}

/**
 * Sends standard JSON responses from controllers.
 *
 * NOTE: Keeps the response shape the same across all API routes.
 */
export class ApiResponse {
  static success<T>(
    res: Response,
    message: string,
    data?: T,
    statusCode = 200,
  ): Response {
    const responseBody: ApiResponseEnvelope<T> = {
      success: true,
      message,
    };

    if (data !== undefined) {
      responseBody.data = data;
    }

    return res.status(statusCode).json(responseBody);
  }

  static created<T>(res: Response, message: string, data?: T): Response {
    return ApiResponse.success(res, message, data, 201);
  }

  static paginated<T, P extends object = Record<string, unknown>>(
    res: Response,
    message: string,
    data: T,
    pagination: P,
    statusCode = 200,
  ): Response {
    const responseBody: ApiResponseEnvelope<T, P> = {
      success: true,
      message,
      data,
      pagination,
    };

    return res.status(statusCode).json(responseBody);
  }

  static noContent(res: Response): Response {
    return res.status(204).send();
  }
}
