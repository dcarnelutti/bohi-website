import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getI18n } from "@/lib/i18n";
import { SHOW_INACTIVE } from "@/lib/catalog";
import { loginHref } from "@/lib/paths";
import { createSupabaseServer, getProfile, getSessionUser } from "@/lib/supabase-server";
import { CartCheckout } from "@/components/checkout/CartCheckout";
import shop from "@/components/shop/shop.module.css";
import acc from "@/components/account/account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.checkout.title} | BohiApp`, robots: { index: false, follow: false } };
}

// El carrito vive en CartProvider (en el navegador y en `carts`), así que el
// formulario lo arma el cliente. Aquí solo se exige la sesión y la mayoría de
// edad, y se leen el teléfono y el crédito, que son de la cuenta.
export default async function CheckoutPage() {
  const user = await getSessionUser();
  if (!user) redirect(loginHref("/checkout"));
  const profile = await getProfile();
  if (profile && !profile.age_confirmed_at) redirect(`/welcome?next=${encodeURIComponent("/checkout")}`);

  const db = await createSupabaseServer();
  const [{ m, locale, intl }, { data: me }, { data: credit }] = await Promise.all([
    getI18n(),
    db.from("users").select("phone").eq("id", user.id).maybeSingle(),
    db.from("user_credits").select("balance_cents").eq("user_id", user.id).maybeSingle(),
  ]);

  return (
    <div className={shop.container}>
      <div className={acc.pageHead}>
        <Link href="/cart" className={acc.link} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <ChevronLeft size={16} aria-hidden /> {m.checkout.backToCart}
        </Link>
        <h1 style={{ marginTop: 8 }}>{m.checkout.title}</h1>
      </div>
      <CartCheckout
        locale={locale}
        intl={intl}
        creditCents={Number(credit?.balance_cents ?? 0)}
        phone={(me?.phone as string | null) ?? null}
        showInactive={SHOW_INACTIVE}
      />
    </div>
  );
}
