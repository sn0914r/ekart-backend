import joi from "joi";
import { SHIPPING_STATUS } from "#constants/index.js";

export const createOrderSchema = joi.object({
  shippingAddress: joi.object({
    name: joi.string().required(),
    address: joi.string().min(25).required(),
    phone: joi
      .string()
      .pattern(/^\+91\d{10}$/)
      .required(),
    city: joi.string().required(),
    state: joi.string().required(),
    country: joi.string().optional(),
    pincode: joi.string().required(),
  }),
});

export const updateOrderStatusSchema = joi.object({
  orderStatus: joi.string().uppercase().valid("CANCELLED").optional(),
});

export const updateShippingStatusSchema = joi.object({
  shippingStatus: joi
    .string()
    .uppercase()
    .valid(...Object.values(SHIPPING_STATUS))
    .optional(),
});

export const orderIdParamSchema = joi.object({
  id: joi
    .alternatives()
    .try(
      joi.string().hex().length(24),
      joi.string().pattern(/^EK-[A-Z0-9]{6}$/i),
    )
    .required(),
});

