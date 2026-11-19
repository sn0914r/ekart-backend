import mongoose, {
  type Types,
  type SortOrder,
} from "mongoose";
import OrderModel, {
  type IOrder,
  type IOrderItem,
  type IShippingAddress,
} from "#db/models/order.model.js";
import ProductModel, { type IProduct } from "#db/models/product.model.js";
import CartModel, { type ICart } from "#db/models/cart.model.js";
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  SHIPPING_STATUS,
  VALID_ORDER_SORT_FIELDS,
} from "#constants/index.js";

export type OrderWithId = IOrder & { _id: Types.ObjectId | string };

export interface FindOrdersQuery {
  page?: string | number;
  limit?: string | number;
  sort?: string;
  search?: string;
  paymentStatus?: string;
  orderStatus?: string;
  shippingStatus?: string;
}

export interface PaginationResult {
  page: number;
  limit: number;
  totalPages: number;
  totalOrders: number;
}

export interface CreateOrderData {
  userId: string;
  email: string;
  shippingAddress: IShippingAddress;
  orderSnapshot: IOrderItem[];
  subTotal: number;
}

export interface CancelOrderWithStockRestorationParams {
  targetPaymentStatus: string;
  refundData?: {
    refundId: string;
    gatewayRefundId?: string | null;
    amountInRupees: number;
    status?: string;
    reason?: string | null;
    createdAt?: Date;
  } | null;
  isPaid: boolean;
  orderSnapshot: IOrderItem[];
}

export class OrderRepository {
  private static buildPagination(query: FindOrdersQuery = {}) {
    let { page = 1, limit = 10 } = query;

    page = typeof page === "string" ? parseInt(page, 10) : page;
    limit = typeof limit === "string" ? parseInt(limit, 10) : limit;

    if (isNaN(page) || page < 1) page = 1;
    if (isNaN(limit) || limit < 1) limit = 10;

    limit = Math.min(limit, 50);
    const skip = (page - 1) * limit;

    return { page, limit, skip };
  }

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

    if (orderStatus && Object.values(ORDER_STATUS).includes(orderStatus as any)) {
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

  private static buildSort(
    query: FindOrdersQuery = {},
  ): Record<string, SortOrder> {
    const { sort = null } = query;
    const sortOptions: Record<string, SortOrder> = {};

    if (!sort) {
      return { createdAt: -1 };
    }

    const sortFields = sort.split(",");
    const validSortFields = sortFields.filter((field) =>
      VALID_ORDER_SORT_FIELDS.includes(field.trim() as any),
    );

    validSortFields.forEach((field) => {
      const cleanField = field.trim();
      const isDesc = cleanField.startsWith("-") ? -1 : 1;
      const fieldName = isDesc === -1 ? cleanField.slice(1) : cleanField;

      sortOptions[fieldName] = isDesc;
    });

    if (!sortOptions.createdAt) {
      sortOptions.createdAt = -1;
    }

    return sortOptions;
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
    const { page, limit, skip } = OrderRepository.buildPagination(query);
    const filter = OrderRepository.buildFilter(query, userId);
    const sort = OrderRepository.buildSort(query);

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
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalOrders / limit) || 1,
        totalOrders,
      },
    };
  }

  static async findOrderById(
    orderId: string,
    userId: string | null = null,
    projection: Record<string, number> | null = null,
  ): Promise<OrderWithId | null> {
    const query: Record<string, any> = orderId.startsWith("EK-")
      ? { orderId }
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
  ): Promise<{ cancelledOrder: OrderWithId; updatedProductIds: string[] }> {
    const session = await mongoose.startSession();
    const updatedProductIds: string[] = [];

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
        orderSnapshot.forEach((item) => {
          if (item.productId) {
            updatedProductIds.push(item.productId.toString());
          }
        });
      }

      await session.commitTransaction();
      return { cancelledOrder: cancelledOrder!, updatedProductIds };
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
