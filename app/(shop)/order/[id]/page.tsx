import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n";
import { isUuid } from "@/lib/catalog";
import { money } from "@/lib/format";
import { loginHref } from "@/lib/paths";
import { createSupabaseServer, getSessionUser } from "@/lib/supabase-server";
import { APP_STORE_URL } from "@/lib/site";
import { AwaitConfirmation } from "@/components/booking/AwaitConfirmation";
import { SlotWhen } from "@/components/booking/SlotWhen";
import { ClearCart } from "@/components/checkout/ClearCart";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/booking/booking.module.css";

type Params = Promise<{ id: string }>;
type Search = Promise<{ placed?: string; redirect_status?: string }>;

type Line = {
  qty: number;
  product?: { title?: string; price?: number };
  variant?: { price_modifier?: number; attributes?: Record<string, string> } | null;
};

type Order = {
  id: string;
  status: string;
  payment_status: string;
  total: number;
  items: Line[] | null;
  store_id: string | null;
  cash_store_ids: string[] | null;
  pickup_requests: { mode?: string; requested_at?: string | null }[] | null;
  stripe_payment_intent_id: string | null;
};

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.order.title} | BohiApp`, robots: { index: false, follow: false } };
}

export default async function OrderPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  const sp = await searchParams;
  const placed = sp.placed === "1";
  const user = await getSessionUser();
  if (!user) redirect(loginHref(`/order/${id}${placed ? "?placed=1" : ""}`));
  if (!isUuid(id)) notFound();

  const db = await createSupabaseServer();
  const { data } = await db
    .from("orders")
    .select("id, status, payment_status, total, items, store_id, cash_store_ids, pickup_requests, stripe_payment_intent_id")
    .eq("id", id)
    .maybeSingle();
  const order = data as Order | null;
  if (!order) notFound();

  const [{ m, intl }, { data: store }] = await Promise.all([
    getI18n(),
    order.store_id
      ? db.from("stores").select("id, name, accepts_cash, accepts_card_on_pickup").eq("id", order.store_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const o = m.order;

  const card = !!order.stripe_payment_intent_id;
  const unpaid = order.payment_status === "pending";
  // Con tarjeta, 'pending' es "el webhook todavía no llegó". Un intento
  // rechazado deja la orden 'cancelled' aunque el reintento con otra tarjeta
  // pase después, así que recién llegados del checkout se espera igual.
  const failed = card && unpaid && (sp.redirect_status === "failed" || (order.status === "cancelled" && !placed));
  const waiting = card && unpaid && !failed;
  const cancelled = !failed && !waiting && order.status === "cancelled";

  if (failed) {
    return (
      <div className={shop.container}>
        <div className={s.done}>
          <img src="/illustrations/warning-sign.svg" alt="" />
          <h1>{o.notCompleted}</h1>
          <p>{o.notCompletedBody}</p>
          <div className={s.doneActions}>
            <Link href="/cart" className={shop.btnPrimary}>
              {o.backToCart}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const total = money(Number(order.total));
  const atStore = (order.cash_store_ids ?? []).length > 0;
  const tender = !store
    ? ""
    : store.accepts_cash && store.accepts_card_on_pickup
      ? o.tenderCashOrCard
      : store.accepts_cash
        ? o.tenderCash
        : o.tenderCard;
  const pickup = (order.pickup_requests ?? [])[0];
  const lines = Array.isArray(order.items) ? order.items : [];

  return (
    <div className={shop.container}>
      {placed && <ClearCart orderId={order.id} />}
      <div className={s.done}>
        <img src={waiting ? "/illustrations/hourglass.svg" : cancelled ? "/illustrations/warning-sign.svg" : "/illustrations/check-badge.svg"} alt="" />
        <h1>{waiting ? o.confirming : cancelled ? o.cancelled : placed ? o.placed : o.title}</h1>

        <div className={s.doneCard}>
          {store && (
            <div className={s.summaryItem}>
              <span>{o.storeLabel}</span>
              <span>{store.name}</span>
            </div>
          )}
          {lines.map((l, i) => {
            const unit = Number(l.product?.price ?? 0) + Number(l.variant?.price_modifier ?? 0);
            const variant = l.variant?.attributes ? Object.values(l.variant.attributes).join(" / ") : "";
            return (
              <div key={i} className={s.summaryLine}>
                <span>
                  {l.product?.title ?? ""}
                  {variant ? ` (${variant})` : ""} × {l.qty}
                </span>
                <span>{money(unit * l.qty)}</span>
              </div>
            );
          })}
          <div className={s.summaryTotal}>
            <span>{m.checkout.total}</span>
            <strong>{total}</strong>
          </div>
        </div>

        {waiting ? (
          <AwaitConfirmation waiting={o.confirming} slow={o.confirmingSlow} />
        ) : cancelled ? (
          <p>{o.cancelledBody}</p>
        ) : (
          <>
            {!card && atStore && <p>{o.payAtStore(total, tender)}</p>}
            {card && !atStore && <p>{o.paidCard(total)}</p>}
            {pickup?.mode === "scheduled" && pickup.requested_at ? (
              <p>
                {o.pickupAt} <SlotWhen iso={pickup.requested_at} intl={intl} />. {o.pickupConfirm}
              </p>
            ) : (
              <p>{o.pickupAsap}</p>
            )}
          </>
        )}
        <p>{o.seeInApp}</p>
        <div className={s.doneActions}>
          {store && (
            <Link href={`/store/${store.id}`} className={shop.btnGhost}>
              {o.viewStore}
            </Link>
          )}
          <Link href="/?tab=products" className={shop.btnGhost}>
            {o.keepShopping}
          </Link>
          <a href={APP_STORE_URL} className={shop.btnGhost}>
            {m.nav.getApp}
          </a>
        </div>
      </div>
    </div>
  );
}
