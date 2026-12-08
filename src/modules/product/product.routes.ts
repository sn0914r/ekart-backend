import { Router } from "express";
import { authenticate, requireRole } from "#middlewares/auth.middleware.js";
import { upload } from "#middlewares/upload.middleware.js";
import { validate, validateFile } from "#middlewares/validation.middleware.js";
import { parseJsonFields } from "#middlewares/parseJsonFields.middleware.js";
import { USER_ROLES } from "#constants/index.js";
import { ProductController } from "./product.controller.js";
import {
  addProductSchema,
  updateProductSchema,
  productIdParamSchema,
  productColorQuerySchema,
} from "./product.schema.js";

export const productsRouter: Router = Router();

const validateProductId = validate(productIdParamSchema, "params");
const adminReadOnly = requireRole([USER_ROLES.ADMIN, USER_ROLES.DEMO_ADMIN]);
const adminWriteOnly = requireRole([USER_ROLES.ADMIN]);

productsRouter.get("/products", ProductController.getActiveProducts);

productsRouter.get("/products/meta", ProductController.getProductMeta);

productsRouter.get(
  "/products/colors",
  validate(productColorQuerySchema, "query"),
  ProductController.getProductColors,
);

productsRouter.get(
  "/products/:id",
  validateProductId,
  ProductController.getActiveProductDetails,
);

productsRouter.get(
  "/admin/products",
  authenticate,
  adminReadOnly,
  ProductController.adminGetProductsList,
);

productsRouter.get(
  "/admin/products/:id",
  authenticate,
  adminReadOnly,
  validateProductId,
  ProductController.adminGetProductById,
);

productsRouter.post(
  "/admin/products",
  authenticate,
  adminWriteOnly,
  upload,
  validateFile,
  parseJsonFields("data"),
  validate(addProductSchema),
  ProductController.adminAddProduct,
);

productsRouter.patch(
  "/admin/products/:id",
  authenticate,
  adminWriteOnly,
  validateProductId,
  validate(updateProductSchema),
  ProductController.adminUpdateProduct,
);

productsRouter.delete(
  "/admin/products/:id",
  authenticate,
  adminWriteOnly,
  validateProductId,
  ProductController.adminDeleteProduct,
);
