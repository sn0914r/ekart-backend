import { InsightsRepository } from "./insights.repository.js";
import {
  type DashboardOverview,
  type AnalyticsReport,
} from "./insights.types.js";

export class InsightsService {
  /** Loads the store dashboard overview by fetching stats and orders in parallel. */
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
      totalPaidOrders > 0
        ? Math.round((totalRevenue / totalPaidOrders) * 100) / 100
        : 0;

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
