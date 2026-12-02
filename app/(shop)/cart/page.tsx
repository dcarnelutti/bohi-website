import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n";
import { SHOW_INACTIVE } from "@/lib/catalog";
import { CartView } from "@/components/cart/CartView";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/account/account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.cart.title} | BohiApp`, robots: { index: false } };
}

// El carrito vive en el navegador (invitado) o en la tabla `carts` (con
// cuenta), así que la página la arma el cliente. Ver CartProvider.
export default async function CartPage() {
  const { m, locale } = await getI18n();
  return (
    <div className={shop.container}>
      <div className={s.pageHead}>
        <h1>{m.cart.title}</h1>
      </div>
      <CartView locale={locale} showInactive={SHOW_INACTIVE} />
    </div>
  );
}
