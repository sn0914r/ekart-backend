import mongoose, { type Types } from "mongoose";
import {
  ERROR_CODES,
  PAYMENT_STATUS,
  ORDER_STATUS,
  SHIPPING_STATUS,
} from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import OrderModel, { type IOrder } from "#db/models/order.model.js";
import ProductModel from "#db/models/product.model.js";

export type OrderWithId = IOrder & { _id: Types.ObjectId | string };

export interface UpdatePaymentInitiationParams {
  paymentId: string;
  gateway: string;
  method?: string;
  userId: string;
  pushHistory?: boolean;
}

export interface UpdatePaymentStatusParams {
  paymentStatus: string;
  paymentId: string;
  gateway: string;
  method?: string;
  userId: string;
}

export class PaymentRepository {
  static async findOrderById(
    orderId: string,
    userId: string | null = null,
  ): Promise<OrderWithId | null> {
    const query: Record<string, any> = { _id: orderId };
    if (userId) query.userId = userId;
    return await OrderModel.findOne(query).lean<OrderWithId | null>();
  }

  static async updatePaymentInitiation(
    orderId: string,
    {
      paymentId,
      gateway,
      method,
      userId,
      pushHistory = true,
    }: UpdatePaymentInitiationParams,
  ): Promise<OrderWithId | null> {
    const updateOps: Record<string, any> = {
      $set: {
        "paymentDetails.poePaymentId": paymentId,
        "paymentDetails.gateway": gateway,
        "paymentDetails.paymentMethod": method,
      },
    };

    if (pushHistory) {
      updateOps.$push = {
        paymentStatusHistory: {
          status: PAYMENT_STATUS.PENDING,
          at: new Date(),
          by: userId,
        },
      };
    }

    return await OrderModel.findByIdAndUpdate(orderId, updateOps, {
      returnDocument: "after",
    }).lean<OrderWithId | null>();
  }

  static async updatePaymentStatus(
    orderId: string | Types.ObjectId,
    {
      paymentStatus,
      paymentId,
      gateway,
      method,
      userId,
    }: UpdatePaymentStatusParams,
  ): Promise<OrderWithId | null> {
    return await OrderModel.findByIdAndUpdate(
      orderId,
      {
        $set: {
          paymentStatus,
          "paymentDetails.poePaymentId": paymentId,
          "paymentDetails.gateway": gateway,
          "paymentDetails.paymentMethod": method,
        },
        $push: {
          paymentStatusHistory: {
            status: paymentStatus,
            at: new Date(),
            by: userId,
          },
        },
      },
      { returnDocument: "after" },
    ).lean<OrderWithId | null>();
  }

  /**
   * Deducts inventory and confirms order in a MongoDB transaction
   */
  static async deductStockAndConfirmOrder(
    order: OrderWithId,
    {
      paymentStatus,
      paymentId,
      gateway,
      method,
      userId,
    }: UpdatePaymentStatusParams,
  ): Promise<{ updatedProductIds: string[] }> {
    const session = await mongoose.startSession();
    const updatedProductIds: string[] = [];

    await session.withTransaction(async () => {
      for (const item of order.orderSnapshot) {
        const targetProduct = await ProductModel.findById(
          item.productId,
        ).session(session);

        if (!targetProduct || !targetProduct.isActive) {
          throw new AppError(
            `${item.name ? item.name + " " : ""}Product not found`,
            404,
            ERROR_CODES.NOT_FOUND_ERROR,
          );
        }

        if (targetProduct.stock < (item.quantity || 0)) {
          throw new AppError(
            `Product (${targetProduct.name}) out of stock`,
            400,
            ERROR_CODES.OUT_OF_STOCK,
          );
        }

        targetProduct.stock -= item.quantity || 0;
        await targetProduct.save({ session });
        if (item.productId) {
          updatedProductIds.push(item.productId.toString());
        }
      }

      await OrderModel.findByIdAndUpdate(
        order._id,
        {
          $set: {
            paymentStatus,
            orderStatus: ORDER_STATUS.CONFIRMED,
            "paymentDetails.poePaymentId": paymentId,
            "paymentDetails.gateway": gateway,
            "paymentDetails.paymentMethod": method,
            shippingStatusHistory: [
              {
                status: SHIPPING_STATUS.PENDING,
                at: new Date(),
                by: userId,
              },
            ],
          },
          $push: {
            paymentStatusHistory: {
              status: paymentStatus,
              at: new Date(),
              by: userId,
            },
            orderStatusHistory: {
              status: ORDER_STATUS.CONFIRMED,
              at: new Date(),
              by: userId,
            },
          },
        },
        { session },
      );
    });

    await session.endSession();
    return { updatedProductIds };
  }
}
