import { type Request, type Response, type NextFunction } from "express";
import { redisClient } from "#clients/redis.js";
import { ERROR_CODES } from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { logger } from "#utils/logger.js";

export const rateLimiter = (
  maxAttempts: number,
  route: string,
  timeInSeconds: number = 300,
) => {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const key = `ratelimit:${route}:${req.ip}`;

    let count = 0;
    let ttl = 0;

    try {
      count = await redisClient.incr(key);

      if (count === 1) {
        await redisClient.expire(key, timeInSeconds);
      }

      ttl = await redisClient.ttl(key);
    } catch (error) {
      /**
       * NOTE: Fail open if Redis fails so real users can still log in and register.
       */
      logger.warn(
        `Rate limiter skipped because Redis failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return next();
    }

    if (count > maxAttempts) {
      const minutes = Math.ceil(ttl / 60);
      const time = ttl >= 60 ? `${minutes} minute(s)` : `${ttl} second(s)`;

      throw new AppError(
        `Too many requests, try again after ${time}`,
        429,
        ERROR_CODES.RATE_LIMIT_ERROR,
      );
    }

    next();
  };
};
