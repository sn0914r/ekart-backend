import joi from "joi";

export const createPaymentOrderSchema = joi.object({
  orderId: joi
    .alternatives()
    .try(
      joi.string().trim().hex().length(24),
      joi
        .string()
        .trim()
        .pattern(/^EK-[A-Z0-9]{6}$/i),
    )
    .required(),
  method: joi.string().trim().lowercase().min(2).max(30).optional(),
});
