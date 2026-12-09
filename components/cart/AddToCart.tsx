"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { MonoIcon } from "@/components/SchemeIcon";
import type { Locale } from "@/lib/i18n";
import { MAX_QTY, type CartItem, type CartProduct } from "@/lib/cart";
import { messages } from "@/lib/messages";
import { useCart } from "./CartProvider";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/account/account.module.css";

export function QtyStepper({
  value,
  max,
  onChange,
  labels,
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
  labels: { quantity: string; less: string; more: string };
}) {
  return (
    <div className={s.stepper} role="group" aria-label={labels.quantity}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={labels.less}>
        <Minus size={16} aria-hidden />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={labels.more}>
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}

/**
 * El botón de la página de producto. Respeta la regla de una tienda por pedido
 * igual que `useAddToCart` de la app: si el carrito es de otra tienda, pregunta
 * antes de vaciarlo, porque la persona puede llevar rato armándolo.
 */
export function AddToCart({ locale, product, disabled }: { locale: Locale; product: CartProduct; disabled?: boolean }) {
  const m = messages[locale].cart;
  const { add, replaceWith, ready } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const max = product.stock !== null && product.stock > 0 && !product.preorder_enabled ? Math.min(product.stock, MAX_QTY) : MAX_QTY;

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 6000);
    return () => clearTimeout(t);
  }, [added]);

  const item = (): CartItem => ({ product_id: product.id, qty, product });

  function onAdd() {
    const result = add(item());
    if (result.ok) setAdded(true);
    else dialog.current?.showModal();
  }

  function onReplace() {
    replaceWith(item());
    dialog.current?.close();
    setAdded(true);
  }

  return (
    <>
      <div className={s.addRow}>
        <QtyStepper value={qty} max={max} onChange={(n) => setQty(Math.max(1, Math.min(max, n)))} labels={m} />
        <button
          type="button"
          className={`${shop.btnPrimary} ${disabled || !ready ? s.btnDisabled : ""}`}
          onClick={onAdd}
          disabled={disabled || !ready}
        >
          <MonoIcon name="cart" light="alpha" size={18} />
          {m.addToCart}
        </button>
      </div>
      <div aria-live="polite">
        {added && (
          <div className={s.addedBox}>
            <span>
              <MonoIcon name="check-circle" size={18} /> {m.added}
            </span>
            <Link href="/cart">{m.goToCart}</Link>
          </div>
        )}
      </div>

      <dialog ref={dialog} className={s.dialog} aria-labelledby="other-store-title">
        <h2 id="other-store-title">{m.otherStoreTitle}</h2>
        <p>{m.otherStoreBody}</p>
        <div className={s.dialogActions}>
          <button type="button" className={shop.btnGhost} onClick={() => dialog.current?.close()} autoFocus>
            {m.cancel}
          </button>
          <button type="button" className={shop.btnPrimary} onClick={onReplace}>
            {m.otherStoreConfirm}
          </button>
        </div>
      </dialog>
    </>
  );
}
