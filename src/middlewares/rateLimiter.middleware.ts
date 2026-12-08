import { type Request, type Response, type NextFunction } from "express";
import { redisClient } from "#clients/redis.js";
import { ERROR_CODES } from "#constants/index.js";
import { AppError } from "#errors/AppError.js";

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

    const count = await redisClient.incr(key);

    if (count === 1) {
      await redisClient.expire(key, timeInSeconds);
    }

    const ttl = await redisClient.ttl(key);

    const minutes = Math.ceil(ttl / 60);
    const time = ttl >= 60 ? `${minutes} minute(s)` : `${ttl} second(s)`;

    if (count > maxAttempts) {
      throw new AppError(
        `Too many requests, try again after ${time}`,
        429,
        ERROR_CODES.RATE_LIMIT_ERROR,
      );
    }

    next();
  };
};
