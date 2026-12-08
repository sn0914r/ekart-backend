import { type FormattedCartItem } from "./cart.types.js";

export class CartMapper {
  /**
   * Filters out deleted products and shapes cart items with images and pricing.
   */
  static toCartItemDTOs(items: any[] = []): FormattedCartItem[] {
    return (
      items
        // NOTE: Skip items where the product was deleted so the cart does not crash when reading product fields.
        .filter((item) => item.productId && typeof item.productId === "object")
        .map((item) => {
          const product = item.productId;

          return {
            productId: product._id,
            name: product.name,
            price: product.price,
            thumbnail: product.images?.[0] || null,
            stock: product.stock ?? 0,
            quantity: item.quantity,
            size: item.variant?.size || null,
            color: product.attributes?.color || null,
          };
        })
    );
  }
}
