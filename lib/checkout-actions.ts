"use server";

import { createSupabaseServer, getSessionUser } from "./supabase-server";
import { isUuid } from "./catalog";
import { getI18n } from "./i18n";
import { toE164 } from "./phone";

// El pedido se crea igual que en la app: `create-order` lee los precios de la
// base, decide qué parte se cobra con tarjeta y qué parte en la tienda, y guarda
// la fila como 'pending'. La web solo manda referencias (producto, variante,
// cantidad) y lo que la persona eligió; el webhook de Stripe la pasa a 'paid'.

export type OrderLine = { product_id: string; variant_id?: string | null; qty: number };

export type PlaceOrderInput = {
  items: OrderLine[];
  storeId: string;
  payAtStore: boolean;
  applyCredit: boolean;
  pickup: { mode: "asap" | "scheduled"; requestedAt: string | null };
  phone: string;
};

export type PlaceOrderResult =
  | { ok: true; orderId: string; clientSecret: string; stripeAccountId: string }
  | { ok: true; orderId: string; clientSecret: null }
  | { ok: false; error: string; signedOut?: boolean; notConnected?: boolean; unavailable?: boolean };

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const { m, locale } = await getI18n();
  const c = m.checkout;

  const raw = Array.isArray(input?.items) ? input.items : [];
  if (raw.length === 0 || raw.length > 100 || !isUuid(String(input?.storeId))) return { ok: false, error: c.failed };
  const items: OrderLine[] = [];
  for (const it of raw) {
    const qty = Number(it?.qty);
    const variant = it?.variant_id ? String(it.variant_id) : null;
    if (!isUuid(String(it?.product_id)) || (variant && !isUuid(variant)) || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return { ok: false, error: c.failed };
    }
    items.push({ product_id: String(it.product_id), variant_id: variant, qty });
  }
  const when = input.pickup?.requestedAt ? Date.parse(input.pickup.requestedAt) : NaN;
  const scheduled = input.pickup?.mode === "scheduled" && !Number.isNaN(when);

  const user = await getSessionUser();
  const db = await createSupabaseServer();
  const token = user ? (await db.auth.getSession()).data.session?.access_token : null;
  if (!user || !token) return { ok: false, error: c.failed, signedOut: true };

  // El teléfono de contacto queda en su perfil, como en la app. Si falla, el
  // pedido sigue: es un dato para la tienda, no una condición para comprar.
  const phone = toE164(String(input.phone ?? ""));
  if (phone) await db.from("users").update({ phone }).eq("id", user.id);

  let status = 0;
  let data: Record<string, unknown> | null = null;
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/create-order`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, apikey: ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        items,
        applyCredit: !!input.applyCredit,
        cashStoreIds: input.payAtStore ? [input.storeId] : [],
        pickups: [
          {
            storeId: input.storeId,
            mode: scheduled ? "scheduled" : "asap",
            requestedAt: scheduled ? new Date(when).toISOString() : null,
          },
        ],
      }),
      cache: "no-store",
    });
    status = res.status;
    data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  } catch {
    return { ok: false, error: c.failed };
  }

  const orderId = typeof data?.orderId === "string" ? data.orderId : null;
  if (status === 200 && orderId) {
    const clientSecret = typeof data?.clientSecret === "string" ? data.clientSecret : null;
    const stripeAccountId = typeof data?.stripeAccountId === "string" ? data.stripeAccountId : null;
    if (clientSecret && stripeAccountId) return { ok: true, orderId, clientSecret, stripeAccountId };
    // Sin client secret no hay nada que cobrar: todo se paga en la tienda (o es
    // una cuenta de prueba de @shopflow.test, que el servidor no cobra).
    if (!clientSecret) return { ok: true, orderId, clientSecret: null };
    return { ok: false, error: c.failed };
  }

  if (status === 401) return { ok: false, error: c.failed, signedOut: true };
  const code = typeof data?.code === "string" ? data.code : "";
  const serverText = typeof data?.error === "string" ? data.error : "";
  // Los mensajes de preventa vienen del servidor en castellano y nombran el
  // producto; en inglés se usa uno genérico.
  if (code === "PREORDER_SOLD_OUT") return { ok: false, error: locale === "es" && serverText ? serverText : c.preorderSoldOut };
  if (code === "PREORDER_CLOSED") return { ok: false, error: locale === "es" && serverText ? serverText : c.preorderClosed };
  if (code === "STORE_NOT_CONNECTED") return { ok: false, error: c.notConnected, notConnected: true };
  if (code === "MULTI_STORE_CART") return { ok: false, error: c.multiStore };
  if (/no longer available|Unknown product|Unknown variant/i.test(serverText)) {
    return { ok: false, error: c.unavailable, unavailable: true };
  }
  return { ok: false, error: c.failed };
}
