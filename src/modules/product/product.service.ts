import { redisClient } from "#clients/redis.js";
import {
  ERROR_CODES,
  PRODUCT_SORT_OPTIONS,
  STOCK_STATUS,
} from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { CloudinaryProvider } from "#providers/cloudinary.provider.js";
import {
  ProductRepository,
  type ProductQueryOptions,
} from "./product.repository.js";
import { type IProduct } from "#db/models/product.model.js";
import { type Types } from "mongoose";

export class ProductService {
  static async getActiveProducts(query: ProductQueryOptions): Promise<{
    page: number;
    totalPages: number;
    totalItems: number;
    products: any[];
  }> {
    const key = `products:${JSON.stringify(query) || ""}`;
    const cachedProductsData = await redisClient.get(key);

    if (cachedProductsData) {
      return JSON.parse(cachedProductsData);
    }

    const { products, total, page, limit } =
      await ProductRepository.findPaginatedProducts(query, {
        activeOnly: true,
      });

    const data = {
      page,
      totalPages: Math.ceil(total / limit) || 1,
      totalItems: total,
      products,
    };

    await redisClient.setex(key, 30, JSON.stringify(data));
    return data;
  }

  static async getActiveProductDetails(
    id: string | Types.ObjectId,
  ): Promise<IProduct & { _id: Types.ObjectId }> {
    const key = `product:${id}`;
    const cachedProduct = await redisClient.get(key);

    if (cachedProduct) {
      return JSON.parse(cachedProduct);
    }

    const product = await ProductRepository.findProductById(id, {
      updatedAt: 0,
      createdAt: 0,
    });

    if (!product || !product.isActive) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    await redisClient.setex(key, 3600, JSON.stringify(product));
    return product;
  }

  static async getProductColors(
    name: string,
  ): Promise<{ _id: Types.ObjectId | string; color: string }[]> {
    const key = `product:colors:${name}`;
    const cachedColors = await redisClient.get(key);

    if (cachedColors) {
      return JSON.parse(cachedColors);
    }

    const colors = await ProductRepository.findColorVariantsByProductName(name);

    await redisClient.setex(key, 3600, JSON.stringify(colors));
    return colors;
  }

  static async getProductMeta(): Promise<any> {
    const key = "products:meta";
    const cachedMeta = await redisClient.get(key);

    if (cachedMeta) {
      return JSON.parse(cachedMeta);
    }

    const [categories, priceRange] = await Promise.all([
      ProductRepository.findDistinctCategories({ isActive: true }),
      ProductRepository.getPriceRange({ isActive: true }),
    ]);

    const categoryOptions = categories
      .filter(Boolean)
      .sort()
      .map((cat) => ({
        label: cat.charAt(0).toUpperCase() + cat.slice(1),
        value: cat,
      }));

    const sortOptions = [
      { label: "Newest", value: PRODUCT_SORT_OPTIONS.NEWEST },
      { label: "Price: Low to High", value: PRODUCT_SORT_OPTIONS.PRICE_ASC },
      { label: "Price: High to Low", value: PRODUCT_SORT_OPTIONS.PRICE_DESC },
    ];

    const stockStatuses = [
      { label: "In Stock", value: STOCK_STATUS.IN_STOCK },
      { label: "Low Stock", value: STOCK_STATUS.LOW_STOCK },
      { label: "Out of Stock", value: STOCK_STATUS.OUT_OF_STOCK },
    ];

    const productStatuses = [
      { label: "Active", value: "ACTIVE" },
      { label: "Inactive", value: "NOT_ACTIVE" },
    ];

    const data = {
      categories: categoryOptions,
      sortOptions,
      stockStatuses,
      productStatuses,
      priceRange,
    };

    await redisClient.setex(key, 3600, JSON.stringify(data));
    return data;
  }

  static async adminGetProductsList(query: ProductQueryOptions): Promise<{
    products: any[];
    pagination: {
      limit: number;
      page: number;
      totalProducts: number;
      totalPages: number;
    };
  }> {
    const { products, total, page, limit } =
      await ProductRepository.findPaginatedProducts(query, {
        activeOnly: false,
      });

    return {
      products,
      pagination: {
        limit,
        page,
        totalProducts: total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  static async adminGetProductById(
    id: string | Types.ObjectId,
  ): Promise<IProduct & { _id: Types.ObjectId }> {
    const product = await ProductRepository.findProductById(id);
    if (!product) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }
    return product;
  }

  static async adminAddProduct({
    files,
    name,
    price,
    isActive,
    stock,
    description,
    category,
    attributes,
  }: {
    files?: Express.Multer.File[];
    name: string;
    price: number;
    isActive?: boolean;
    stock: number;
    description: string;
    category: any;
    attributes: { color: string; size: string[] };
  }): Promise<IProduct & { _id: Types.ObjectId }> {
    const images = await CloudinaryProvider.uploadImages(files || []);

    const product = await ProductRepository.createProduct({
      name,
      price,
      isActive,
      images,
      stock,
      description,
      category,
      attributes,
    });

    await ProductService.invalidateProductCaches(product._id.toString(), name);
    return product;
  }

  static async adminUpdateProduct(
    id: string | Types.ObjectId,
    updates: Partial<IProduct>,
  ): Promise<IProduct & { _id: Types.ObjectId }> {
    const oldProduct = await ProductRepository.findProductById(id);
    if (!oldProduct) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    const updatedProduct = await ProductRepository.updateProductById(
      id,
      updates,
    );

    if (!updatedProduct) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    await ProductService.invalidateProductCaches(
      id.toString(),
      oldProduct.name,
    );
    if (updates.name && updates.name !== oldProduct.name) {
      await redisClient.del(`product:colors:${updates.name}`);
    }

    return updatedProduct;
  }

  static async adminDeleteProduct(
    id: string | Types.ObjectId,
  ): Promise<IProduct & { _id: Types.ObjectId }> {
    const deletedProduct = await ProductRepository.deleteProductById(id);
    if (!deletedProduct) {
      throw new AppError("Product not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }

    await ProductService.invalidateProductCaches(
      id.toString(),
      deletedProduct.name,
    );
    return deletedProduct;
  }

  private static async invalidateProductCaches(
    productId?: string,
    productName?: string,
  ): Promise<void> {
    const keys = await redisClient.keys("products:*");
    const keysToDelete = [...keys];

    if (productId) {
      keysToDelete.push(`product:${productId}`);
    }

    if (productName) {
      keysToDelete.push(`product:colors:${productName}`);
    }

    if (keysToDelete.length > 0) {
      await redisClient.del(keysToDelete);
    }
  }
}
