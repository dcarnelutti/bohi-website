import { getI18n } from "@/lib/i18n";
import { getSessionUser } from "@/lib/supabase-server";
import { SiteFooter, SiteHeader } from "@/components/shop/Chrome";
import { CartProvider } from "@/components/cart/CartProvider";
import styles from "@/components/shop/shop.module.css";

// Cabecera y pie de la tienda. Las páginas legales, el FAQ y /r/<token> quedan
// fuera de este grupo y conservan su propio diseño.
//
// El carrito envuelve todo el grupo: la cabecera muestra cuántos productos hay
// y cualquier página puede agregar. Cambia de dueño cuando cambia la sesión.
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [i18n, user] = await Promise.all([getI18n(), getSessionUser()]);
  return (
    <CartProvider userId={user?.id ?? null}>
      <SiteHeader i18n={i18n} user={user} />
      <main className={styles.page}>{children}</main>
      <SiteFooter i18n={i18n} />
    </CartProvider>
  );
}
