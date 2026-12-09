import { MonoIcon } from "@/components/SchemeIcon";
import type { I18n } from "@/lib/i18n";
import { APP_STORE_URL } from "@/lib/site";
import styles from "./shop.module.css";

/**
 * Fase 1: la web todavía no cobra. El botón lleva a la app y lo dice claro, en
 * lugar de un "Comprar" que termina en otra parte sin avisar. En la fase 3 este
 * panel pasa a ser el carrito, la reserva o la compra de entradas.
 */
export function BuyPanel({
  i18n,
  label,
  children,
}: {
  i18n: I18n;
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={styles.buyPanel}>
      {children}
      <a href={APP_STORE_URL} className={`${styles.btnPrimary} ${styles.btnBlock}`}>
        <MonoIcon name="smartphone" light="alpha" size={18} />
        {label}
      </a>
      <p>{i18n.m.buy.soon}</p>
    </div>
  );
}
