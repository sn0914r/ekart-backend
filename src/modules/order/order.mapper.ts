import { type Types } from "mongoose";
import {
  type IOrderItem,
  type IStatusHistory,
} from "#db/models/order.model.js";
import { type ICart } from "#db/models/cart.model.js";
import { type IProduct } from "#db/models/product.model.js";
import { ORDER_TIMELINE_LABELS, ERROR_CODES } from "#constants/index.js";
import { AppError } from "#errors/AppError.js";
import { type TimelineEvent, type OrderWithId } from "./order.types.js";

export class OrderMapper {
  /**
   * Builds the order items with current prices so old receipts never change.
   */
  static toSnapshot(
    cart: ICart,
    products: (IProduct & { _id: Types.ObjectId })[],
  ): IOrderItem[] {
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    return cart.items.map(({ productId, quantity }) => {
      const product = productMap.get(productId.toString());
      if (!product) {
        throw new AppError(
          `Product not available: ${productId}`,
          404,
          ERROR_CODES.NOT_FOUND_ERROR,
        );
      }
      if (product.stock < quantity) {
        throw new AppError(
          `Item (${product.name}) out of stock, available: ${product.stock}`,
          409,
          ERROR_CODES.BAD_REQUEST_ERROR,
        );
      }
      return {
        productId: product._id,
        quantity,
        name: product.name,
        unitPrice: product.price,
        imageUrl: product.images?.[0] || undefined,
        lineTotal: product.price * quantity,
      };
    });
  }

  /**
   * Combines order, shipping, and payment steps into one list sorted by date.
   */
  static toTimeline({
    paymentStatusHistory = [],
    orderStatusHistory = [],
    shippingStatusHistory = [],
  }: {
    paymentStatusHistory?: IStatusHistory[];
    orderStatusHistory?: IStatusHistory[];
    shippingStatusHistory?: IStatusHistory[];
  }): TimelineEvent[] {
    const mapEvents = (
      history: IStatusHistory[],
      type: string,
      labels: Record<string, string>,
    ): TimelineEvent[] =>
      history.map(({ status, at }) => ({
        type,
        status: status || "",
        label: (status && labels[status]) || status || "",
        at,
      }));

    // NOTE: Skip the first pending payment so we do not show two steps at checkout time.
    const paymentEvents =
      paymentStatusHistory.length > 1
        ? paymentStatusHistory.slice(1)
        : paymentStatusHistory;

    return [
      ...mapEvents(orderStatusHistory, "ORDER", ORDER_TIMELINE_LABELS.ORDER),
      ...mapEvents(
        shippingStatusHistory,
        "SHIPPING",
        ORDER_TIMELINE_LABELS.SHIPPING,
      ),
      ...mapEvents(paymentEvents, "PAYMENT", ORDER_TIMELINE_LABELS.PAYMENT),
    ].sort(
      (a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime(),
    );
  }

  /**
   * Prepares order details for customer or admin view.
   */
  static toOrderDetailDTO(order: OrderWithId, isCustomer = false) {
    const timeline = OrderMapper.toTimeline(order);

    // NOTE: Hide internal history logs from customers; keep them for admins to debug issues.
    if (isCustomer) {
      const {
        orderStatusHistory,
        paymentStatusHistory,
        shippingStatusHistory,
        ...cleanOrder
      } = order;
      return { ...cleanOrder, timeline };
    }

    return { ...order, timeline };
  }
}
