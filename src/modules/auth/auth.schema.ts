import joi from "joi";

export const registerUserSchema = joi.object({
  name: joi.string().trim().min(2).max(50).required(),
  email: joi.string().email().trim().lowercase().required(),
  password: joi.string().min(6).max(128).required(),
});

export const loginUserSchema = joi.object({
  email: joi.string().email().trim().lowercase().required(),
  password: joi.string().required(),
});

export const refreshTokenSchema = joi.object({
  refreshToken: joi.string().required(),
});

export const forgotPasswordSchema = joi.object({
  email: joi.string().email().trim().lowercase().required(),
});

export const resetPasswordQuerySchema = joi.object({
  token: joi.string().required(),
});

export const resetPasswordSchema = joi.object({
  newPassword: joi.string().min(6).max(128).required(),
});
