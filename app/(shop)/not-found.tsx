import { getI18n } from "@/lib/i18n";
import { EmptyState } from "@/components/shop/Cards";
import styles from "@/components/shop/shop.module.css";

export default async function NotFound() {
  const { m } = await getI18n();
  return (
    <div className={styles.container}>
      <div className={styles.section}>
        <EmptyState
          art="magnifying-glass"
          title={m.notFound.title}
          body={m.notFound.body}
          cta={{ href: "/", label: m.notFound.cta }}
          large
        />
      </div>
    </div>
  );
}
