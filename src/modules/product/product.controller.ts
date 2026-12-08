import { type Request, type Response } from "express";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { getIdParam } from "#utils/param.util.js";
import { ProductCustomerService } from "./product-customer.service.js";
import { ProductAdminService } from "./product-admin.service.js";

export class ProductController {
  static async getActiveProducts(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const products = await ProductCustomerService.getActiveProducts(req.query);

    return ApiResponse.success(res, "Products fetched successfully", products);
  }

  static async getActiveProductDetails(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);
    const product = await ProductCustomerService.getActiveProductDetails(id);

    return ApiResponse.success(res, "Product fetched successfully", product);
  }

  static async getProductColors(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const name = req.query.name as string;
    const colors = await ProductCustomerService.getProductColors(name);

    return ApiResponse.success(
      res,
      "Available colors fetched successfully",
      colors,
    );
  }

  static async getProductMeta(_req: Request, res: Response): Promise<Response> {
    const meta = await ProductCustomerService.getProductMeta();

    return ApiResponse.success(
      res,
      "Product metadata fetched successfully",
      meta,
    );
  }

  static async adminGetProductsList(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { products, pagination } =
      await ProductAdminService.adminGetProductsList(req.query);

    return ApiResponse.paginated(
      res,
      "Products fetched successfully",
      products,
      pagination,
    );
  }

  static async adminGetProductById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);
    const product = await ProductAdminService.adminGetProductById(id);

    return ApiResponse.success(res, "Product fetched successfully", product);
  }

  static async adminAddProduct(req: Request, res: Response): Promise<Response> {
    const files = req.files as Express.Multer.File[] | undefined;
    const product = await ProductAdminService.adminAddProduct({
      files,
      ...req.body,
    });

    return ApiResponse.created(res, "Product added successfully", product);
  }

  static async adminUpdateProduct(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);
    const updates = req.body;

    const updatedProduct = await ProductAdminService.adminUpdateProduct(
      id,
      updates,
    );

    return ApiResponse.success(
      res,
      "Product updated successfully",
      updatedProduct,
    );
  }

  static async adminDeleteProduct(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);

    const deletedProduct = await ProductAdminService.adminDeleteProduct(id);

    return ApiResponse.success(
      res,
      "Product deleted successfully",
      deletedProduct,
    );
  }
}
