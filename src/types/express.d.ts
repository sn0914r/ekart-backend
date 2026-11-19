import { Role } from "#constants/index.js";

export interface AuthUser {
  userId: string;
  email: string;
  role: Role;
  [key: string]: any;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
