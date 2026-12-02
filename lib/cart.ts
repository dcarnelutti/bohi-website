/**
 * El carrito de la web es el mismo de la app: una fila en `carts` por usuario,
 * con los items como JSON. Por eso los tipos copian `CartItem` de la app
 * (`shopflow/types/index.ts`) y el producto viaja como instantánea completa:
 * la app pinta el carrito con `product.title`, `product.price`,
 * `product.images` y `variant.price_modifier`, sin volver a consultar.
 *
 * El precio de la instantánea es solo para mostrar. El total que se cobra lo
 * calcula `create-order` en el servidor.
 */

export type CartProduct = {
  id: string;
  title: string;
  description: string | null;
  price: number;
  images: string[];
  category: string | null;
  stock: number | null;
  store_id: string;
  is_active?: boolean;
  country_origin?: string | null;
  preorder_enabled?: boolean | null;
  preorder_deadline?: string | null;
  preorder_payment?: string | null;
  preorder_note?: string | null;
};

export type CartVariant = {
  id: string;
  product_id: string;
  sku?: string;
  price_modifier: number;
  stock?: number;
  attributes: Record<string, string>;
};

export type CartItem = {
  product_id: string;
  variant_id?: string;
  qty: number;
  product: CartProduct;
  variant?: CartVariant;
};

export const MAX_QTY = 99;

export const sameLine = (a: Pick<CartItem, "product_id" | "variant_id">, b: Pick<CartItem, "product_id" | "variant_id">) =>
  a.product_id === b.product_id && (a.variant_id ?? null) === (b.variant_id ?? null);

/** La tienda del carrito, o null si está vacío. Un pedido = una tienda (migración 084). */
export function cartStoreId(items: CartItem[]): string | null {
  for (const i of items) if (i.product?.store_id) return i.product.store_id;
  return null;
}

export function unitPrice(item: CartItem): number {
  return (item.product?.price ?? 0) + (item.variant?.price_modifier ?? 0);
}

export function countItems(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.qty, 0);
}

export function addLine(items: CartItem[], item: CartItem): CartItem[] {
  if (items.some((i) => sameLine(i, item))) {
    return items.map((i) => (sameLine(i, item) ? { ...i, qty: Math.min(MAX_QTY, i.qty + item.qty) } : i));
  }
  return [...items, item];
}

/**
 * Deja los items de una sola tienda, como `keepOneStore` de la app: un carrito
 * guardado antes de la 084 puede mezclar tiendas y el servidor lo rechazaría
 * al cobrar.
 */
export function keepOneStore(items: CartItem[], preferred?: string | null): CartItem[] {
  const target = preferred ?? cartStoreId(items);
  if (!target) return items;
  return items.filter((i) => !i.product?.store_id || i.product.store_id === target);
}

/**
 * Lo que armó como invitado se junta con lo guardado en su cuenta, con la misma
 * regla que `load()` de la app: lo local manda en las cantidades, lo guardado
 * que no choca se suma, y si son de tiendas distintas gana la tienda local.
 */
export function mergeGuestCart(local: CartItem[], saved: CartItem[]): CartItem[] {
  if (local.length === 0) return keepOneStore(saved);
  const merged = [...local];
  for (const s of saved) if (!merged.some((i) => sameLine(i, s))) merged.push(s);
  return keepOneStore(merged, cartStoreId(local));
}

/** Lo que llega de la base se valida antes de usarlo: puede venir de cualquier versión de la app. */
export function parseItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (i): i is CartItem =>
      !!i &&
      typeof i === "object" &&
      typeof (i as CartItem).product_id === "string" &&
      typeof (i as CartItem).qty === "number" &&
      (i as CartItem).qty > 0 &&
      !!(i as CartItem).product &&
      typeof (i as CartItem).product === "object",
  );
}
