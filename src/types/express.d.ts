import { type Role } from "#constants/index.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        role: Role;
        name?: string;
        [key: string]: unknown;
      };
    }
  }
}

export {};
