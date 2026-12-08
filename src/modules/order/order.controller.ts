import type { Request, Response } from "express";
import { ApiResponse } from "#utils/apiResponse.util.js";
import { getIdParam } from "#utils/param.util.js";
import { OrderCustomerService } from "./order-customer.service.js";
import { OrderAdminService } from "./order-admin.service.js";

export class OrderController {
  static async createOrder(req: Request, res: Response): Promise<Response> {
    const { userId, email } = req.user!;
    const { shippingAddress } = req.body;

    const orderDetails = await OrderCustomerService.createOrder({
      userId,
      email: email || "",
      shippingAddress,
    });

    return ApiResponse.created(res, "Order created successfully", orderDetails);
  }

  static async getUserOrders(req: Request, res: Response): Promise<Response> {
    const { userId } = req.user!;
    const { orders, pagination } = await OrderCustomerService.getUserOrders(
      userId,
      req.query,
    );

    return ApiResponse.paginated(
      res,
      "Orders fetched successfully",
      orders,
      pagination,
    );
  }

  static async getUserOrderById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);
    const { userId } = req.user!;

    const order = await OrderCustomerService.getUserOrderById(userId, id);

    return ApiResponse.success(res, "Order fetched successfully", order);
  }

  static async cancelOrder(req: Request, res: Response): Promise<Response> {
    const id = getIdParam(req);
    const { userId } = req.user!;

    const order = await OrderCustomerService.cancelOrder(userId, id);

    return ApiResponse.success(res, "Order updated successfully", order);
  }

  static async getOrderRefunds(req: Request, res: Response): Promise<Response> {
    const id = getIdParam(req);
    const user = req.user!;

    const refundDetails = await OrderCustomerService.getOrderRefunds(id, user);

    return ApiResponse.success(
      res,
      "Order refunds fetched successfully",
      refundDetails,
    );
  }

  static async adminGetOrders(req: Request, res: Response): Promise<Response> {
    const { orders, pagination } = await OrderAdminService.adminGetOrders(
      req.query,
    );

    return ApiResponse.paginated(
      res,
      "Orders fetched successfully",
      orders,
      pagination,
    );
  }

  static async adminGetOrderById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);

    const order = await OrderAdminService.adminGetOrderById(id);

    return ApiResponse.success(res, "Order fetched successfully", order);
  }

  static async adminUpdateShippingStatus(
    req: Request,
    res: Response,
  ): Promise<Response> {
    const id = getIdParam(req);
    const { userId } = req.user!;
    const { shippingStatus } = req.body;

    const updatedOrder = await OrderAdminService.adminUpdateShippingStatus(
      id,
      userId,
      shippingStatus,
    );

    return ApiResponse.success(
      res,
      "Order shipping status updated successfully",
      updatedOrder,
    );
  }
}
