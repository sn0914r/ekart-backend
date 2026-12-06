import { type Types } from "mongoose";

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

export interface DashboardOverview {
  stats: {
    totalRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    lowStockCount: number;
  };
  recentOrders: RecentOrderItem[];
  lowStockItems: LowStockProduct[];
  recentActivity: Array<{
    _id: any;
    orderStatus?: string;
    paymentStatus?: string;
    createdAt?: Date;
    subTotal?: number;
  }>;
}

export interface AnalyticsReport {
  monthlyRevenue: MonthlyRevenueItem[];
  orderStatusDistribution: OrderStatusDistributionItem[];
  topProducts: TopProductItem[];
  metrics: {
    totalRevenue: number;
    totalPaidOrders: number;
    averageOrderValue: number;
  };
}
