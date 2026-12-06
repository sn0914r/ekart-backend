import { type FormattedWishlistItem } from "./wishlist.types.js";

export class WishlistMapper {
  /**
   * Builds clean wishlist items with product name, price, and thumbnail.
   *
   * NOTE: Skips items where the product was deleted from the catalog
   * so reading missing product fields never crashes the response.
   */
  static toWishlistItemDTOs(items: any[] = []): FormattedWishlistItem[] {
    return items
      .filter((item) => item.productId && typeof item.productId === "object")
      .map((item) => {
        const product = item.productId;

        return {
          productId: product._id,
          name: product.name,
          price: product.price,
          thumbnail: product.images?.[0] || null,
        };
      });
  }
}
