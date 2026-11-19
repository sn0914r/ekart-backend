import {
  InsightsRepository,
  type RecentOrderItem,
  type LowStockProduct,
  type MonthlyRevenueItem,
  type OrderStatusDistributionItem,
  type TopProductItem,
} from "./insights.repository.js";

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

export class InsightsService {
  static async adminGetDashboardOverview(): Promise<DashboardOverview> {
    const [
      totalRevenue,
      totalOrders,
      pendingOrders,
      lowStockCount,
      recentOrders,
      lowStockItems,
    ] = await Promise.all([
      InsightsRepository.getTotalPaidRevenue(),
      InsightsRepository.getTotalOrdersCount(),
      InsightsRepository.getPendingOrdersCount(),
      InsightsRepository.getLowStockCount(10),
      InsightsRepository.getRecentOrders(10),
      InsightsRepository.getLowStockProducts(10, 5),
    ]);

    // INFO: Deriving recent activity from recent orders (first 5) without extra DB round-trip
    const recentActivity = recentOrders.slice(0, 5).map((order) => ({
      _id: order._id,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      createdAt: order.createdAt,
      subTotal: order.subTotal,
    }));

    return {
      stats: {
        totalRevenue,
        totalOrders,
        pendingOrders,
        lowStockCount,
      },
      recentOrders,
      lowStockItems,
      recentActivity,
    };
  }

  static async adminGetAnalyticsReport(): Promise<AnalyticsReport> {
    const [monthlyRevenue, orderStatusDistribution, topProducts] =
      await Promise.all([
        InsightsRepository.getMonthlyRevenueAggregation(),
        InsightsRepository.getOrderStatusDistributionAggregation(),
        InsightsRepository.getTopProductsAggregation(),
      ]);

    const totalRevenue = monthlyRevenue.reduce(
      (sum, item) => sum + item.revenue,
      0,
    );

    const totalPaidOrders = monthlyRevenue.reduce(
      (sum, item) => sum + item.count,
      0,
    );

    const averageOrderValue =
      totalPaidOrders > 0 ? totalRevenue / totalPaidOrders : 0;

    return {
      monthlyRevenue,
      orderStatusDistribution,
      topProducts,
      metrics: {
        totalRevenue,
        totalPaidOrders,
        averageOrderValue,
      },
    };
  }
}

