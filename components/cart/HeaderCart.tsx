"use client";

import Link from "next/link";
import { MonoIcon } from "@/components/SchemeIcon";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { useCart } from "./CartProvider";
import s from "@/components/account/account.module.css";

export function HeaderCart({ locale }: { locale: Locale }) {
  const { count, ready } = useCart();
  const m = messages[locale].nav;
  const shown = ready ? count : 0;
  return (
    <Link href="/cart" className={s.iconLink} aria-label={shown ? m.cartWith(shown) : m.cart}>
      <MonoIcon name="cart" size={22} />
      {shown > 0 && (
        <span className={s.badge} aria-hidden>
          {shown > 99 ? "99+" : shown}
        </span>
      )}
    </Link>
  );
}
