import OrderModel from "#db/models/order.model.js";
import ProductModel from "#db/models/product.model.js";
import { PAYMENT_STATUS, ORDER_STATUS } from "#constants/index.js";
import type { Types } from "mongoose";

export interface RecentOrderItem {
  _id: Types.ObjectId | string;
  email?: string;
  subTotal?: number;
  orderStatus?: string;
  paymentStatus?: string;
  createdAt?: Date;
}

export interface LowStockProduct {
  _id: Types.ObjectId | string;
  name: string;
  stock: number;
  category: string;
  images?: string[];
}

export interface MonthlyRevenueItem {
  _id: {
    month: number;
    year: number;
  };
  revenue: number;
  count: number;
}

export interface OrderStatusDistributionItem {
  _id: string;
  count: number;
}

export interface TopProductItem {
  _id: Types.ObjectId | string;
  revenue: number;
  totalSold: number;
  productName?: string;
  image?: string;
}

export class InsightsRepository {
  static async getTotalPaidRevenue(): Promise<number> {
    const result = await OrderModel.aggregate([
      {
        $match: {
          paymentStatus: PAYMENT_STATUS.PAID,
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$subTotal" },
        },
      },
    ]);

    return result[0]?.total || 0;
  }

  static async getTotalOrdersCount(): Promise<number> {
    return await OrderModel.countDocuments();
  }

  static async getPendingOrdersCount(): Promise<number> {
    return await OrderModel.countDocuments({
      orderStatus: ORDER_STATUS.CREATED,
    });
  }

  static async getLowStockCount(threshold: number = 10): Promise<number> {
    return await ProductModel.countDocuments({ stock: { $lt: threshold } });
  }

  static async getRecentOrders(limit: number = 10): Promise<RecentOrderItem[]> {
    return await OrderModel.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .select("email subTotal orderStatus paymentStatus createdAt")
      .lean<RecentOrderItem[]>();
  }

  static async getLowStockProducts(
    threshold: number = 10,
    limit: number = 5,
  ): Promise<LowStockProduct[]> {
    return await ProductModel.find({ stock: { $lt: threshold } })
      .select("name stock category images")
      .limit(limit)
      .lean<LowStockProduct[]>();
  }

  static async getMonthlyRevenueAggregation(): Promise<MonthlyRevenueItem[]> {
    return await OrderModel.aggregate<MonthlyRevenueItem>([
      {
        $match: {
          paymentStatus: PAYMENT_STATUS.PAID,
        },
      },
      {
        $group: {
          _id: {
            month: { $month: "$createdAt" },
            year: { $year: "$createdAt" },
          },
          revenue: { $sum: "$subTotal" },
          count: { $sum: 1 },
        },
      },
      {
        $sort: {
          "_id.year": 1,
          "_id.month": 1,
        },
      },
    ]);
  }

  static async getOrderStatusDistributionAggregation(): Promise<
    OrderStatusDistributionItem[]
  > {
    return await OrderModel.aggregate<OrderStatusDistributionItem>([
      {
        $group: {
          _id: "$orderStatus",
          count: { $sum: 1 },
        },
      },
    ]);
  }

  static async getTopProductsAggregation(
    limit: number = 5,
  ): Promise<TopProductItem[]> {
    return await OrderModel.aggregate<TopProductItem>([
      {
        $match: {
          paymentStatus: PAYMENT_STATUS.PAID,
        },
      },
      {
        $unwind: "$orderSnapshot",
      },
      {
        $group: {
          _id: "$orderSnapshot.productId",
          revenue: { $sum: "$orderSnapshot.lineTotal" },
          totalSold: { $sum: "$orderSnapshot.quantity" },
          productName: { $first: "$orderSnapshot.name" },
        },
      },
      {
        $sort: { revenue: -1 },
      },
      {
        $limit: limit,
      },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      {
        $unwind: "$product",
      },
      {
        $project: {
          revenue: 1,
          totalSold: 1,
          productName: 1,
          image: { $arrayElemAt: ["$product.images", 0] },
        },
      },
    ]);
  }
}

