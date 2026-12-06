import joi from "joi";
import { PRODUCT_CATEGORIES } from "#constants/index.js";

const categoryValues = Object.values(PRODUCT_CATEGORIES);

export const addProductSchema = joi.object({
  name: joi.string().trim().min(1).max(200).required(),
  price: joi.number().positive().required(),
  stock: joi.number().integer().min(0).required(),
  isActive: joi.boolean().default(true),
  description: joi.string().trim().min(1).required(),
  category: joi
    .string()
    .valid(...categoryValues)
    .required(),
  attributes: joi
    .object({
      color: joi.string().trim().min(1).required(),
      size: joi.array().items(joi.string().trim().min(1)).min(1).required(),
    })
    .required(),
});

export const updateProductSchema = joi
  .object({
    name: joi.string().trim().min(1).max(200).optional(),
    price: joi.number().positive().optional(),
    stock: joi.number().integer().min(0).optional(),
    isActive: joi.boolean().optional(),
    description: joi.string().trim().min(1).optional(),
    category: joi
      .string()
      .valid(...categoryValues)
      .optional(),
    attributes: joi
      .object({
        color: joi.string().trim().min(1).optional(),
        size: joi.array().items(joi.string().trim().min(1)).min(1).optional(),
      })
      .min(1)
      .optional(),
  })
  .min(1);

export const productIdParamSchema = joi.object({
  id: joi.string().hex().length(24).required().messages({
    "string.length": "Invalid product ID format",
    "string.hex": "Invalid product ID format",
  }),
});

export const productColorQuerySchema = joi.object({
  name: joi.string().trim().required().messages({
    "any.required": "Product name is required",
  }),
});
