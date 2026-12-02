import { getI18n } from "@/lib/i18n";
import { SiteFooter, SiteHeader } from "@/components/shop/Chrome";
import styles from "@/components/shop/shop.module.css";

// Cabecera y pie de la tienda. Las páginas legales, el FAQ y /r/<token> quedan
// fuera de este grupo y conservan su propio diseño.
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const i18n = await getI18n();
  return (
    <>
      <SiteHeader i18n={i18n} />
      <main className={styles.page}>{children}</main>
      <SiteFooter i18n={i18n} />
    </>
  );
}
