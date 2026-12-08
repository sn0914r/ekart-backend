export const USER_ROLES = {
  USER: "user",
  ADMIN: "admin",
  DEMO_ADMIN: "demo-admin",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export type Role = UserRole;

export const VALID_USER_SORT_FIELDS = [
  "createdAt",
  "-createdAt",
  "name",
  "-name",
  "email",
  "-email",
  "role",
  "-role",
] as const;
