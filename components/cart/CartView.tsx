"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LogIn, Smartphone, Trash2, UserPlus } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { MAX_QTY, unitPrice, type CartProduct } from "@/lib/cart";
import { money } from "@/lib/format";
import { messages } from "@/lib/messages";
import { APP_STORE_URL } from "@/lib/site";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { QtyStepper } from "./AddToCart";
import { useCart } from "./CartProvider";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/account/account.module.css";

type Store = { id: string; name: string; logo_url: string | null; is_active: boolean };
type Fresh = Partial<CartProduct> & { id: string; is_active: boolean };

const PRODUCT_COLUMNS =
  "id, title, description, price, images, category, stock, store_id, is_active, country_origin, preorder_enabled, preorder_deadline, preorder_payment, preorder_note";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/**
 * `showInactive` es la bandera de la vista previa de la LAN
 * (CATALOG_SHOW_INACTIVE): ahí la tienda de demostración está inactiva y sin
 * esto todo el carrito saldría como no disponible.
 */
export function CartView({ locale, showInactive = false }: { locale: Locale; showInactive?: boolean }) {
  const m = messages[locale].cart;
  const { ready, signedIn, items, storeId, setQty, remove, refreshProducts } = useCart();
  const [store, setStore] = useState<Store | null>(null);
  const [fresh, setFresh] = useState<Map<string, Fresh> | null>(null);
  const ids = useMemo(() => [...new Set(items.map((i) => i.product_id))].sort().join(","), [items]);

  // La instantánea del carrito puede ser vieja (se guardó cuando se agregó).
  // Se consulta lo de ahora para mostrar el precio vigente y avisar si algo ya
  // no se vende. El total real lo calcula el servidor al cobrar.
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

  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    supabaseBrowser()
      .from("stores")
      .select("id, name, logo_url, is_active")
      .eq("id", storeId)
      .maybeSingle()
      .then(({ data }: { data: unknown }) => {
        if (!cancelled) setStore((data as Store | null) ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  if (!ready) {
    return <div className={s.cartLayout} aria-busy="true" style={{ minHeight: 240 }} />;
  }

  if (items.length === 0) {
    return (
      <div className={`${shop.empty} ${shop.emptyLarge}`} style={{ marginBottom: 56 }}>
        <img src="/illustrations/shopping-bag.svg" alt="" />
        <div>
          <h3>{m.empty}</h3>
          <p>{m.emptySub}</p>
          <Link href="/?tab=products">{m.continueShopping}</Link>
        </div>
      </div>
    );
  }

  // Sin datos frescos todavía, se confía en la instantánea. Con datos frescos,
  // un producto que no volvió (borrado), que está inactivo o cuya tienda está
  // pausada ya no cuenta para el total.
  const storeOpen = showInactive || store?.is_active !== false;
  const isAvailable = (id: string) => {
    if (!fresh) return true;
    const f = fresh.get(id);
    return !!f && storeOpen && (showInactive || f.is_active !== false);
  };
  const available = items.filter((i) => isAvailable(i.product_id));
  const subtotal = available.reduce((sum, i) => sum + unitPrice(i) * i.qty, 0);
  const count = available.reduce((sum, i) => sum + i.qty, 0);

  return (
    <div className={s.cartLayout}>
      <div className={s.cartList}>
        {store && (
          <Link href={`/store/${store.id}`} className={s.cartStore}>
            {store.logo_url ? (
              <img src={store.logo_url} alt="" />
            ) : (
              <span className={s.storeInitials} aria-hidden>
                {initials(store.name)}
              </span>
            )}
            <span>
              {m.fromStore}
              <strong>{store.name}</strong>
            </span>
          </Link>
        )}
        {items.map((item) => {
          const p = item.product;
          const available = isAvailable(item.product_id);
          const stock = fresh?.get(item.product_id)?.stock ?? p.stock;
          const soldOut = available && stock !== null && stock !== undefined && stock <= 0 && !p.preorder_enabled;
          const max = stock && stock > 0 && !p.preorder_enabled ? Math.min(stock, MAX_QTY) : MAX_QTY;
          const image = p.images?.[0];
          const variant = item.variant ? Object.values(item.variant.attributes ?? {}).join(" / ") : null;
          return (
            <div key={`${item.product_id}-${item.variant_id ?? ""}`} className={`${s.line} ${available ? "" : s.lineUnavailable}`}>
              {image ? (
                <img src={image} alt="" className={s.lineThumb} />
              ) : (
                <span className={`${s.lineThumb} ${s.lineThumbEmpty}`}>
                  <img src="/illustrations/shopping-bag.svg" alt="" />
                </span>
              )}
              <div className={s.lineInfo}>
                <Link href={`/product/${item.product_id}`}>{p.title}</Link>
                <p className={s.lineMeta}>
                  {money(unitPrice(item))}
                  {variant ? ` · ${variant}` : ""}
                  {p.preorder_enabled ? ` · ${m.preorder}` : ""}
                </p>
                {!available && <p className={s.lineWarn}>{m.unavailable}</p>}
                {soldOut && <p className={s.lineWarn}>{m.soldOut}</p>}
              </div>
              <div className={s.lineSide}>
                {available && <span className={s.linePrice}>{money(unitPrice(item) * item.qty)}</span>}
                <div style={{ display: "flex", gap: 6, alignItems: "center", marginLeft: "auto" }}>
                  {available && (
                    <QtyStepper value={item.qty} max={Math.max(max, item.qty)} onChange={(n) => setQty(item, n)} labels={m} />
                  )}
                  <button
                    type="button"
                    className={s.iconLink}
                    onClick={() => remove(item)}
                    aria-label={`${m.remove}: ${p.title}`}
                    title={m.remove}
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <aside className={s.summary}>
        <div className={s.summaryRow}>
          <span>
            {m.subtotal} · {m.items(count)}
          </span>
          <strong>{money(subtotal)}</strong>
        </div>
        <button type="button" className={`${shop.btnPrimary} ${shop.btnBlock} ${s.btnDisabled}`} disabled aria-describedby="checkout-soon">
          {m.checkout}
        </button>
        {signedIn ? (
          <>
            <p id="checkout-soon" className={s.summaryNote}>
              <strong>{m.checkoutSoonTitle}</strong>
              {m.checkoutSoonBody}
            </p>
            <a href={APP_STORE_URL} className={`${shop.btnGhost} ${shop.btnBlock}`}>
              <Smartphone size={18} aria-hidden /> {messages[locale].nav.getApp}
            </a>
            <p className={s.summaryNote}>{m.synced}</p>
          </>
        ) : (
          <>
            <p id="checkout-soon" className={s.summaryNote}>
              <strong>{m.checkoutSoonTitle}</strong>
              {m.guestBody}
            </p>
            <Link href="/login?next=%2Fcart" className={`${shop.btnGhost} ${shop.btnBlock}`}>
              <LogIn size={18} aria-hidden /> {messages[locale].auth.signIn}
            </Link>
            <Link href="/signup?next=%2Fcart" className={`${shop.btnGhost} ${shop.btnBlock}`}>
              <UserPlus size={18} aria-hidden /> {messages[locale].auth.createAccount}
            </Link>
          </>
        )}
      </aside>
    </div>
  );
}
