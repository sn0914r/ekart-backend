import mongoose, { type Types } from "mongoose";
import OrderModel from "#db/models/order.model.js";
import ProductModel, { type IProduct } from "#db/models/product.model.js";
import CartModel, { type ICart } from "#db/models/cart.model.js";
import {
  ERROR_CODES,
  ORDER_STATUS,
  PAYMENT_STATUS,
  SHIPPING_STATUS,
  VALID_ORDER_SORT_FIELDS,
} from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import {
  buildPaginationMeta,
  parsePagination,
} from "#utils/pagination.util.js";
import { parseSort } from "#utils/sort.util.js";
import {
  type OrderWithId,
  type FindOrdersQuery,
  type PaginationResult,
  type CreateOrderData,
  type CancelOrderWithStockRestorationParams,
} from "./order.types.js";
import { type ProductStockEntry } from "#modules/product/product.types.js";

export class OrderRepository {
  private static buildFilter(
    query: FindOrdersQuery = {},
    userId: string | null = null,
  ): Record<string, any> {
    const filters: Record<string, any> = {};

    if (userId) {
      filters.userId = userId;
    }

    const {
      search = null,
      paymentStatus = null,
      orderStatus = null,
      shippingStatus = null,
    } = query;

    if (search && search.trim()) {
      const trimmed = search.trim();
      if (trimmed.toLowerCase().startsWith("ek-")) {
        filters.orderId = { $regex: trimmed, $options: "i" };
      } else {
        filters.email = { $regex: trimmed, $options: "i" };
      }
    }

    if (
      paymentStatus &&
      Object.values(PAYMENT_STATUS).includes(paymentStatus as any)
    ) {
      filters.paymentStatus = paymentStatus as any;
    }

    if (
      orderStatus &&
      Object.values(ORDER_STATUS).includes(orderStatus as any)
    ) {
      filters.orderStatus = orderStatus as any;
    }

    if (
      shippingStatus &&
      Object.values(SHIPPING_STATUS).includes(shippingStatus as any)
    ) {
      filters.shippingStatus = shippingStatus as any;
    }

    return filters;
  }

  static async findOrders(
    query: FindOrdersQuery = {},
    {
      userId = null,
      projection = null,
    }: {
      userId?: string | null;
      projection?: Record<string, number> | null;
    } = {},
  ): Promise<{ orders: OrderWithId[]; pagination: PaginationResult }> {
    const { page, limit, skip } = parsePagination(query);
    const filter = OrderRepository.buildFilter(query, userId);
    const sort = parseSort(query.sort, VALID_ORDER_SORT_FIELDS);

    const defaultProjection = userId
      ? {
          orderId: 1,
          orderSnapshot: 1,
          shippingAddress: 1,
          orderStatus: 1,
          paymentStatus: 1,
          shippingStatus: 1,
          subTotal: 1,
          createdAt: 1,
        }
      : {
          orderId: 1,
          email: 1,
          subTotal: 1,
          paymentStatus: 1,
          shippingStatus: 1,
          orderStatus: 1,
          createdAt: 1,
        };

    const finalProjection = projection || defaultProjection;

    const [orders, totalOrders] = await Promise.all([
      OrderModel.find(filter, finalProjection)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean<OrderWithId[]>(),
      OrderModel.countDocuments(filter),
    ]);

    return {
      orders,
      pagination: buildPaginationMeta<PaginationResult>(
        page,
        limit,
        totalOrders,
        "totalOrders",
      ),
    };
  }

  static async findOrderById(
    orderId: string,
    userId: string | null = null,
    projection: Record<string, number> | null = null,
  ): Promise<OrderWithId | null> {
    const isOrderCode = orderId.toUpperCase().startsWith("EK-");
    const query: Record<string, any> = isOrderCode
      ? { orderId: orderId.toUpperCase() }
      : { _id: orderId };
    if (userId) {
      query.userId = userId;
    }

    let mongoQuery = OrderModel.findOne(query);
    if (projection) {
      mongoQuery = mongoQuery.select(projection);
    }

    return await mongoQuery.lean<OrderWithId | null>();
  }

  static async findOrderByIdOrFail(
    orderId: string,
    userId: string | null = null,
    projection: Record<string, number> | null = null,
  ): Promise<OrderWithId> {
    const order = await OrderRepository.findOrderById(
      orderId,
      userId,
      projection,
    );
    if (!order) {
      throw new AppError("Order not found", 404, ERROR_CODES.NOT_FOUND_ERROR);
    }
    return order;
  }

  static async findCancellableOrder(
    orderId: string,
    userId: string | null = null,
  ): Promise<OrderWithId | null> {
    const query: Record<string, any> = {
      _id: orderId,
      isStockReverted: false,
      orderStatus: {
        $in: [ORDER_STATUS.CREATED, ORDER_STATUS.CONFIRMED],
      },
      shippingStatus: SHIPPING_STATUS.PENDING,
    };

    if (userId) {
      query.userId = userId;
    }

    return await OrderModel.findOne(query).lean<OrderWithId | null>();
  }

  static async createOrderAndClearCart({
    userId,
    email,
    shippingAddress,
    orderSnapshot,
    subTotal,
  }: CreateOrderData): Promise<OrderWithId> {
    const orderStatusHistory = [
      { status: ORDER_STATUS.CREATED, at: new Date(), by: userId },
    ];

    const order = await OrderModel.create({
      userId,
      email,
      orderSnapshot,
      subTotal,
      orderStatusHistory,
      shippingAddress,
    });

    await CartModel.updateOne({ userId }, { $set: { items: [] } });

    return order.toObject() as OrderWithId;
  }

  static async cancelOrderWithStockRestoration(
    orderId: string,
    userId: string,
    {
      targetPaymentStatus,
      refundData = null,
      isPaid = false,
      orderSnapshot,
    }: CancelOrderWithStockRestorationParams,
  ): Promise<{
    cancelledOrder: OrderWithId;
    updatedStocks: ProductStockEntry[];
  }> {
    /**
     * NOTE: Database transaction ensures order cancellation and stock return happen together.
     */
    const session = await mongoose.startSession();
    const updatedStocks: ProductStockEntry[] = [];

    try {
      session.startTransaction();

      const pushUpdates: Record<string, any> = {
        orderStatusHistory: {
          status: ORDER_STATUS.CANCELLED,
          at: new Date(),
          by: userId,
        },
        paymentStatusHistory: {
          status: targetPaymentStatus,
          at: new Date(),
          by: userId,
        },
      };

      if (refundData) {
        pushUpdates["paymentDetails.refunds"] = {
          refundId: refundData.refundId,
          gatewayRefundId: refundData.gatewayRefundId,
          amountInRupees: refundData.amountInRupees,
          status: refundData.status,
          reason: refundData.reason || "Order cancelled by customer",
          createdAt: refundData.createdAt || new Date(),
        };
      }

      const cancelledOrder = await OrderModel.findByIdAndUpdate(
        orderId,
        {
          $set: {
            isStockReverted: true,
            orderStatus: ORDER_STATUS.CANCELLED,
            shippingStatus: SHIPPING_STATUS.CANCELLED,
            paymentStatus: targetPaymentStatus,
          },
          $push: pushUpdates,
        },
        {
          returnDocument: "after",
          session,
        },
      ).lean<OrderWithId | null>();

      /**
       * NOTE: Only return stock if the order was already paid and confirmed.
       */
      if (isPaid && orderSnapshot?.length > 0) {
        const bulkOperations = orderSnapshot.map((item) => ({
          updateOne: {
            filter: { _id: item.productId },
            update: {
              $inc: { stock: item.quantity },
            },
          },
        }));

        await ProductModel.bulkWrite(bulkOperations, { session });

        const restoredIds = orderSnapshot
          .map((item) => item.productId)
          .filter(Boolean);

        if (restoredIds.length > 0) {
          const products = await ProductModel.find(
            { _id: { $in: restoredIds } },
            { stock: 1 },
          )
            .session(session)
            .lean();

          for (const product of products) {
            updatedStocks.push({
              productId: product._id.toString(),
              stock: product.stock ?? 0,
            });
          }
        }
      }

      await session.commitTransaction();
      return { cancelledOrder: cancelledOrder!, updatedStocks };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  static async updateShippingStatus(
    orderId: string,
    userId: string,
    shippingStatus: string,
  ): Promise<OrderWithId | null> {
    return await OrderModel.findByIdAndUpdate(
      orderId,
      {
        $set: { shippingStatus },
        $push: {
          shippingStatusHistory: {
            status: shippingStatus,
            at: new Date(),
            by: userId,
          },
        },
      },
      { returnDocument: "after" },
    ).lean<OrderWithId | null>();
  }

  static async findProductsForOrder(
    productIds: (string | Types.ObjectId)[],
  ): Promise<(IProduct & { _id: Types.ObjectId })[]> {
    return await ProductModel.find({ _id: { $in: productIds } }).lean();
  }

  static async findCartByUserId(userId: string): Promise<ICart | null> {
    return await CartModel.findOne({ userId }).lean<ICart | null>();
  }
}
