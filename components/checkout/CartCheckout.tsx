"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { money } from "@/lib/format";
import { unitPrice, type CartItem, type CartProduct } from "@/lib/cart";
import { isValidPhone, formatPhone } from "@/lib/phone";
import { loginHref } from "@/lib/paths";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { placeOrder, type PlaceOrderInput } from "@/lib/checkout-actions";
import { useCart } from "@/components/cart/CartProvider";
import { StripePayment } from "@/components/payments/StripePayment";
import { PickupPicker, type Pickup } from "./PickupPicker";
import shop from "@/components/shop/shop.module.css";
import acc from "@/components/account/account.module.css";
import s from "@/components/booking/booking.module.css";
import { StickerIcon } from "@/components/SchemeIcon";

type Store = { id: string; name: string; is_active: boolean; accepts_cash: boolean; accepts_card_on_pickup: boolean };
type Fresh = Partial<CartProduct> & { id: string; is_active: boolean };
type Payment = { key: string; orderId: string; clientSecret: string; stripeAccountId: string };

const PRODUCT_COLUMNS =
  "id, title, description, price, images, category, stock, store_id, is_active, country_origin, preorder_enabled, preorder_deadline, preorder_payment, preorder_note";

// Lo mismo que create-order: el crédito llega a $5 por pedido y la tarjeta tiene
// que quedar en al menos $0.50, el mínimo de Stripe.
const MAX_CREDIT_CENTS = 500;
const STRIPE_MIN_CENTS = 50;

const cents = (n: number) => Math.round(n * 100);

/**
 * El checkout del carrito, con las mismas decisiones que `app/checkout.tsx`:
 * retiro (lo antes posible o día y hora), tarjeta o pago en la tienda si la
 * tienda lo acepta, y el crédito de bienvenida solo del lado de la tarjeta.
 * Los montos de aquí son una estimación para mostrar; el cobro lo calcula
 * `create-order` con los precios de la base.
 */
export function CartCheckout({
  locale,
  intl,
  creditCents,
  phone: savedPhone,
  showInactive = false,
}: {
  locale: Locale;
  intl: string;
  creditCents: number;
  phone: string | null;
  showInactive?: boolean;
}) {
  const m = messages[locale].checkout;
  const router = useRouter();
  const { ready, items, storeId, refreshProducts } = useCart();

  const [store, setStore] = useState<Store | null>(null);
  const [acceptsCard, setAcceptsCard] = useState<boolean | null>(null);
  const [fresh, setFresh] = useState<Map<string, Fresh> | null>(null);
  const [payMode, setPayMode] = useState<"card" | "store">("card");
  const [pickup, setPickup] = useState<Pickup>({ mode: "asap", requestedAt: null });
  const [useCredit, setUseCredit] = useState(true);
  const [phone, setPhone] = useState(formatPhone(savedPhone));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; unavailable?: boolean } | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [paying, setPaying] = useState(false);

  const ids = useMemo(() => [...new Set(items.map((i) => i.product_id))].sort().join(","), [items]);

  // Precios y disponibilidad de ahora, no los de cuando se agregó al carrito.
  useEffect(() => {
    if (!ready || !ids) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabaseBrowser().from("products").select(PRODUCT_COLUMNS).in("id", ids.split(","));
      if (cancelled || !data) return;
      const map = new Map<string, Fresh>();
      for (const row of data as Fresh[]) map.set(row.id, { ...row, images: row.images ?? [] });
      setFresh(map);
      refreshProducts(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, ids, refreshProducts]);

  // La tienda y si puede cobrar con tarjeta. Lo segundo va por RPC: las
  // columnas de Stripe no son públicas desde el endurecimiento del 29-07.
  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    const db = supabaseBrowser();
    db.from("stores")
      .select("id, name, is_active, accepts_cash, accepts_card_on_pickup")
      .eq("id", storeId)
      .maybeSingle()
      .then(({ data }: { data: unknown }) => {
        if (!cancelled) setStore((data as Store | null) ?? null);
      });
    db.rpc("store_accepts_card", { p_store_id: storeId }).then(({ data }: { data: unknown }) => {
      if (!cancelled) setAcceptsCard(data === true);
    });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const pickupEligible = !!store && (store.accepts_cash || store.accepts_card_on_pickup);
  // null = todavía no se sabe; se trata como "sí" para no mostrar un aviso que
  // a los 200 ms se desdice.
  const cardUnavailable = acceptsCard === false;
  const noWayToPay = cardUnavailable && !pickupEligible;

  // El modo elegido tiene que seguir siendo posible.
  useEffect(() => {
    if (cardUnavailable && pickupEligible) setPayMode("store");
    else if (!pickupEligible) setPayMode("card");
  }, [cardUnavailable, pickupEligible]);

  if (!ready) return <div className={s.layout} aria-busy="true" style={{ minHeight: 320 }} />;

  if (items.length === 0) {
    return (
      <div className={`${shop.empty} ${shop.emptyLarge}`} style={{ marginBottom: 56 }}>
        <StickerIcon name="cart" />
        <div>
          <h3>{messages[locale].cart.empty}</h3>
          <p>{messages[locale].cart.emptySub}</p>
          <Link href="/?tab=products">{messages[locale].cart.continueShopping}</Link>
        </div>
      </div>
    );
  }

  const storeOpen = showInactive || store?.is_active !== false;
  const isAvailable = (id: string) => {
    if (!fresh) return true;
    const f = fresh.get(id);
    return !!f && storeOpen && (showInactive || f.is_active !== false);
  };
  const blocked = !!fresh && items.some((i) => !isAvailable(i.product_id));
  const preorder = items.some((i) => i.product.preorder_enabled);

  // Qué va a la tarjeta y qué al mostrador, con la regla de create-order: una
  // preventa "al retirar" nunca se cobra ahora y una "prepagada" siempre.
  const split = (i: CartItem) => {
    const p = i.product;
    if (p.preorder_enabled && p.preorder_payment === "on_pickup") return "store";
    if (p.preorder_enabled && p.preorder_payment === "prepaid") return "card";
    return payMode;
  };
  let cardCents = 0;
  let storeCents = 0;
  for (const i of items) {
    const amount = cents(unitPrice(i)) * i.qty;
    if (split(i) === "store") storeCents += amount;
    else cardCents += amount;
  }
  const maxCredit = cardCents - STRIPE_MIN_CENTS;
  const creditOnFile = Math.min(creditCents, MAX_CREDIT_CENTS);
  const availableCredit = maxCredit > 0 ? Math.min(creditOnFile, maxCredit) : 0;
  const credit = useCredit ? availableCredit : 0;
  const payNow = cardCents - credit;
  const total = cardCents + storeCents - credit;

  const methods = !store
    ? ""
    : store.accepts_cash && store.accepts_card_on_pickup
      ? m.cashOrCard
      : store.accepts_cash
        ? m.cashOnly
        : m.cardOnly;

  const phoneOk = !phone.trim() || isValidPhone(phone);
  const canSubmit = !busy && !!storeId && !noWayToPay && !blocked && phoneOk;

  const input = (): PlaceOrderInput => ({
    items: items.map((i) => ({ product_id: i.product_id, variant_id: i.variant_id ?? null, qty: i.qty })),
    storeId: storeId ?? "",
    payAtStore: payMode === "store",
    applyCredit: useCredit && availableCredit > 0,
    pickup,
    phone,
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    const body = input();
    // Volvió del paso de pago sin cambiar nada: se usa el mismo cobro en vez de
    // dejar otro pedido pendiente.
    const key = JSON.stringify({ ...body, phone: undefined });
    if (payment && payment.key === key) {
      setPaying(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await placeOrder(body);
      if (!result.ok) {
        if (result.signedOut) {
          router.push(loginHref("/checkout"));
          return;
        }
        if (result.notConnected) setAcceptsCard(false);
        setError({ text: result.error, unavailable: result.unavailable });
        return;
      }
      if (result.clientSecret) {
        setPayment({ key, orderId: result.orderId, clientSecret: result.clientSecret, stripeAccountId: result.stripeAccountId });
        setPaying(true);
        return;
      }
      router.push(`/order/${result.orderId}?placed=1`);
    } catch {
      setError({ text: m.failed });
    } finally {
      setBusy(false);
    }
  }

  const summary = (
    <aside className={s.summary} aria-labelledby="order-summary">
      <h2 id="order-summary">{m.summary}</h2>
      {items.map((i) => (
        <div key={`${i.product_id}-${i.variant_id ?? ""}`} className={s.summaryLine}>
          <span>
            {i.product.title}
            {i.variant ? ` (${Object.values(i.variant.attributes ?? {}).join(" / ")})` : ""} × {i.qty}
          </span>
          <span>{money(unitPrice(i) * i.qty)}</span>
        </div>
      ))}
      <div className={`${s.summaryLine} ${s.summaryMuted}`} style={{ borderTop: "1px solid var(--border)", marginTop: 6, paddingTop: 10 }}>
        <span>{m.subtotal}</span>
        <span>{money((cardCents + storeCents) / 100)}</span>
      </div>
      {credit > 0 && (
        <div className={`${s.summaryLine} ${s.summaryCredit}`}>
          <span>{m.welcomeCredit}</span>
          <span>−{money(credit / 100)}</span>
        </div>
      )}
      {storeCents > 0 && cardCents > 0 && (
        <>
          <div className={`${s.summaryLine} ${s.summaryMuted}`}>
            <span>{m.payNow}</span>
            <span>{money(payNow / 100)}</span>
          </div>
          <div className={`${s.summaryLine} ${s.summaryMuted}`}>
            <span>{m.payAtPickup}</span>
            <span>{money(storeCents / 100)}</span>
          </div>
        </>
      )}
      <div className={s.summaryTotal}>
        <span>{m.total}</span>
        <strong>{money(total / 100)}</strong>
      </div>
    </aside>
  );

  if (paying && payment && store) {
    return (
      <div className={s.layout}>
        <StripePayment
          locale={locale}
          clientSecret={payment.clientSecret}
          stripeAccountId={payment.stripeAccountId}
          amount={money(payNow / 100)}
          note={m.payingTo(store.name)}
          donePath={`/order/${payment.orderId}?placed=1`}
          backLabel={m.backToOrder}
          onBack={() => setPaying(false)}
        />
        {summary}
      </div>
    );
  }

  return (
    <div className={s.layout}>
      <form className={s.steps} onSubmit={onSubmit} noValidate>
        {preorder && (
          <div className={s.notice}>
            <strong style={{ display: "block", marginBottom: 2 }}>{m.preorderTitle}</strong>
            {m.preorderBody}
          </div>
        )}

        {blocked && (
          <div className={s.block} role="alert">
            {m.unavailableBlock}{" "}
            <Link href="/cart" style={{ color: "inherit", fontWeight: 700 }}>
              {m.reviewCart}
            </Link>
          </div>
        )}

        <section className={s.step} aria-labelledby="pickup-title">
          <h2 id="pickup-title">{m.pickupTitle}</h2>
          <p className={s.muted} style={{ marginBottom: 12 }}>
            {m.pickupSub}
          </p>
          <PickupPicker locale={locale} intl={intl} value={pickup} onChange={setPickup} preorder={preorder} />
        </section>

        <section className={s.step} aria-labelledby="pay-title">
          <h2 id="pay-title">{m.paymentMethod}</h2>
          {cardUnavailable && store && (
            <div className={noWayToPay ? s.block : s.notice}>
              {noWayToPay ? m.storeCannotCharge(store.name) : m.storeCardUnavailable(store.name)}
            </div>
          )}
          {!noWayToPay && (
            <div className={s.options} role="radiogroup" aria-labelledby="pay-title">
              {!cardUnavailable && (
                <label className={s.option}>
                  <input type="radio" name="pay" checked={payMode === "card"} onChange={() => setPayMode("card")} />
                  <span className={s.optionMain}>
                    <strong>{m.cardTitle}</strong>
                    <span>{m.cardSub}</span>
                  </span>
                </label>
              )}
              {pickupEligible && store && (
                <label className={s.option}>
                  <input type="radio" name="pay" checked={payMode === "store"} onChange={() => setPayMode("store")} />
                  <span className={s.optionMain}>
                    <strong>{m.atStoreTitle}</strong>
                    <span>{payMode === "store" ? m.methodAtStore(methods, store.name) : m.atStoreSub}</span>
                  </span>
                </label>
              )}
            </div>
          )}

          {creditOnFile > 0 && (
            <div style={{ marginTop: 14 }}>
              {availableCredit > 0 ? (
                <label className={acc.check}>
                  <input type="checkbox" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} />
                  <span>{m.useCredit(money(availableCredit / 100))}</span>
                </label>
              ) : (
                <p className={s.muted}>{m.creditCardOnly}</p>
              )}
            </div>
          )}
        </section>

        <section className={s.step} aria-labelledby="contact-title">
          <h2 id="contact-title">{m.contact}</h2>
          <p className={s.muted} style={{ marginBottom: 12 }}>
            {m.contactSub}
          </p>
          <div className={acc.field}>
            <label htmlFor="co-phone">{m.phone}</label>
            <input
              id="co-phone"
              type="tel"
              className={acc.input}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              inputMode="tel"
              placeholder="(587) 555-1234"
              maxLength={20}
              aria-invalid={!phoneOk}
              aria-describedby={phoneOk ? undefined : "co-phone-error"}
            />
            {!phoneOk && (
              <p id="co-phone-error" className={acc.hint} style={{ color: "var(--error, #b42318)" }}>
                {m.phoneInvalid}
              </p>
            )}
          </div>
        </section>

        <div aria-live="polite">
          {error && (
            <div role="alert" className={acc.error}>
              {error.text}
              {error.unavailable && (
                <>
                  {" "}
                  <Link href="/cart">{m.reviewCart}</Link>
                </>
              )}
            </div>
          )}
        </div>

        <div>
          <button
            type="submit"
            className={`${shop.btnPrimary} ${shop.btnBlock} ${busy ? acc.btnBusy : ""} ${canSubmit ? "" : acc.btnBusy}`}
            disabled={!canSubmit}
          >
            {busy ? m.processing : payNow > 0 ? m.continueToPay : m.placeOrder}
          </button>
          <p className={s.footNote}>{payNow > 0 ? m.chargeNow(money(payNow / 100)) : m.noChargeNow}</p>
        </div>
      </form>
      {summary}
    </div>
  );
}
