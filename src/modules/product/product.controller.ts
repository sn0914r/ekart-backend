import { type Request, type Response } from "express";
import { ProductService } from "./product.service.js";

export class ProductController {
  static async getActiveProducts(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const products = await ProductService.getActiveProducts(req.query);

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
    });
  }

  static async getActiveProductDetails(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = req.params.id as string;
    const product = await ProductService.getActiveProductDetails(id);

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: product,
    });
  }

  static async getProductColors(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const name = req.query.name as string;
    const colors = await ProductService.getProductColors(name);

    return res.status(200).json({
      success: true,
      message: "Available colors fetched successfully",
      data: colors,
    });
  }

  static async getProductMeta(_req: Request, res: Response): Promise<Response> {
    const meta = await ProductService.getProductMeta();

    return res.status(200).json({
      success: true,
      message: "Product metadata fetched successfully",
      data: meta,
    });
  }

  static async adminGetProductsList(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const { products, pagination } = await ProductService.adminGetProductsList(
      req.query,
    );

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
      pagination,
    });
  }

  static async adminGetProductById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = req.params.id as string;
    const product = await ProductService.adminGetProductById(id);

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: product,
    });
  }

  static async adminAddProduct(req: Request, res: Response): Promise<Response> {
    const files = req.files as Express.Multer.File[] | undefined;
    const { name, price, isActive, stock, description, category, attributes } =
      req.body;

    const product = await ProductService.adminAddProduct({
      files,
      name,
      price,
      isActive,
      stock,
      description,
      category,
      attributes,
    });

    return res.status(200).json({
      success: true,
      message: "Product added successfully",
      data: product,
    });
  }

  static async adminUpdateProduct(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = req.params.id as string;
    const updates = req.body;

    const updatedProduct = await ProductService.adminUpdateProduct(id, updates);

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: updatedProduct,
    });
  }

  static async adminDeleteProduct(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = req.params.id as string;

    const deletedProduct = await ProductService.adminDeleteProduct(id);

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
      data: deletedProduct,
    });
  }
}
