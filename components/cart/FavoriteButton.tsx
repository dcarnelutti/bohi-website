"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { loginHref } from "@/lib/paths";
import { supabaseBrowser } from "@/lib/supabase-browser";
import s from "@/components/account/account.module.css";

/**
 * Favoritos = la tabla `wishlists` de la app: lo que se guarda aquí aparece
 * allá. Sin cuenta lleva a entrar y vuelve a este producto (en la app el
 * invitado lo guarda solo en el teléfono; en la web eso se perdería).
 */
export function FavoriteButton({
  locale,
  productId,
  userId,
  initial,
}: {
  locale: Locale;
  productId: string;
  userId: string | null;
  initial: boolean;
}) {
  const m = messages[locale].favorites;
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!userId) {
      router.push(loginHref(`/product/${productId}`));
      return;
    }
    if (busy) return;
    const next = !on;
    setOn(next);
    setBusy(true);
    const table = supabaseBrowser().from("wishlists");
    const { error } = next
      ? await table.upsert({ user_id: userId, product_id: productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true })
      : await table.delete().eq("user_id", userId).eq("product_id", productId);
    if (error) setOn(!next);
    setBusy(false);
  }

  return (
    <button
      type="button"
      className={s.heart}
      aria-pressed={on}
      aria-label={on ? m.remove : m.add}
      title={on ? m.remove : m.add}
      onClick={toggle}
    >
      <Heart size={20} fill={on ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}
