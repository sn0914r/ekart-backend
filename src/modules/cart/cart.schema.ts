import joi from "joi";

const objectIdSchema = (fieldName = "Product ID") =>
  joi
    .string()
    .hex()
    .length(24)
    .required()
    .messages({
      "string.length": `${fieldName} must be a 24-character hexadecimal ID`,
      "string.hex": `${fieldName} must be a valid hexadecimal string`,
      "any.required": `${fieldName} is required`,
    });

export const cartItemProductIdSchema = joi.object({
  productId: objectIdSchema("Product ID"),
});

export const addToCartSchema = joi.object({
  productId: objectIdSchema("Product ID"),
  variant: joi
    .object({
      size: joi.string().trim().required(),
    })
    .required(),
});

export const removeCartItemParamSchema = joi.object({
  id: objectIdSchema("Product ID"),
});
