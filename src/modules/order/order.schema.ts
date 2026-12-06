import joi from "joi";
import { ORDER_STATUS, SHIPPING_STATUS } from "#constants/index.js";

export const createOrderSchema = joi.object({
  shippingAddress: joi
    .object({
      name: joi.string().trim().required(),
      address: joi.string().trim().min(10).max(250).required(),
      phone: joi
        .string()
        .trim()
        .pattern(/^\+91\d{10}$/)
        .required(),
      city: joi.string().trim().required(),
      state: joi.string().trim().required(),
      country: joi.string().trim().default("India"),
      pincode: joi
        .string()
        .trim()
        .pattern(/^\d{6}$/)
        .required(),
    })
    .required(),
});

export const updateOrderStatusSchema = joi.object({
  orderStatus: joi
    .string()
    .trim()
    .uppercase()
    .valid(ORDER_STATUS.CANCELLED)
    .optional(),
});

export const updateShippingStatusSchema = joi.object({
  shippingStatus: joi
    .string()
    .trim()
    .uppercase()
    .valid(...Object.values(SHIPPING_STATUS))
    .required(),
});

export const orderIdParamSchema = joi.object({
  id: joi
    .alternatives()
    .try(
      joi.string().trim().hex().length(24),
      joi
        .string()
        .trim()
        .pattern(/^EK-[A-Z0-9]{6}$/i),
    )
    .required(),
});
