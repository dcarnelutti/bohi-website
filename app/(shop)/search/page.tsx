import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/lib/i18n";
import { search } from "@/lib/catalog";
import { eventDay, eventTime, money } from "@/lib/format";
import { EmptyState, Section } from "@/components/shop/Cards";
import styles from "@/components/shop/shop.module.css";
import { Photo } from "@/components/shop/Photo";
import { StickerIcon } from "@/components/SchemeIcon";
import { STICKER_TILE } from "@/lib/schemeIcons";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  // Los resultados de búsqueda no se indexan: son infinitos y casi duplicados.
  return { title: m.meta.searchTitle, robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const i18n = await getI18n();
  const { m, intl } = i18n;
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);

  if (!q) {
    return (
      <div className={styles.container}>
        <div className={styles.section}>
          <EmptyState art="search" title={m.search.prompt} body={m.search.promptBody} large />
        </div>
      </div>
    );
  }

  const r = await search(q);
  const total = r.stores.length + r.products.length + r.providers.length + r.events.length;

  return (
    <div className={styles.container}>
      <h1 style={{ fontSize: 24, fontWeight: 800, marginTop: 24 }}>{m.search.title(q)}</h1>

      {total === 0 && (
        <div className={styles.section}>
          <EmptyState art="search" title={m.search.noResults} body={m.search.noResultsBody} large />
        </div>
      )}

      {r.products.length > 0 && (
        <Section title={m.search.products}>
          <div className={styles.list}>
            {r.products.map((p) => (
              <Link key={p.id} href={`/product/${p.id}`} className={styles.listItem}>
                {p.images?.[0] ? (
                  <Photo src={p.images[0]} className={styles.listItemThumb} loading="lazy" />
                ) : (
                  <span className={`${styles.listItemThumb} ${styles.stickerTile}`} style={{ background: STICKER_TILE.basket }}>
                    <StickerIcon name="basket" size={34} />
                  </span>
                )}
                <div className={styles.listItemMain}>
                  <strong>{p.title}</strong>
                  {p.store_name && <span>{p.store_name}</span>}
                </div>
                <span className={styles.listItemPrice}>{money(p.price)}</span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {r.stores.length > 0 && (
        <Section title={m.search.stores}>
          <div className={styles.list}>
            {r.stores.map((s) => (
              <Link key={s.id} href={`/store/${s.id}`} className={styles.listItem}>
                {s.logo_url ? (
                  <Photo src={s.logo_url} className={styles.listItemThumb} loading="lazy" />
                ) : (
                  <span className={`${styles.listItemThumb} ${styles.stickerTile}`} style={{ background: STICKER_TILE.store }}>
                    <StickerIcon name="store" size={34} />
                  </span>
                )}
                <div className={styles.listItemMain}>
                  <strong>{s.name}</strong>
                  {s.city && <span>{s.city}</span>}
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {r.providers.length > 0 && (
        <Section title={m.search.providers}>
          <div className={styles.list}>
            {r.providers.map((p) => (
              <Link key={p.id} href={`/provider/${p.id}`} className={styles.listItem}>
                <span className={`${styles.listItemThumb} ${styles.stickerTile}`} style={{ background: STICKER_TILE.briefcase }}>
                    <StickerIcon name="briefcase" size={34} />
                  </span>
                <div className={styles.listItemMain}>
                  <strong>{p.company || p.full_name}</strong>
                  <span>{[p.company ? p.full_name : null, p.specialty].filter(Boolean).join(" · ")}</span>
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {r.events.length > 0 && (
        <Section title={m.search.events}>
          <div className={styles.list}>
            {r.events.map((e) => (
              <Link key={e.id} href={`/event/${e.id}`} className={styles.listItem}>
                <span className={`${styles.listItemThumb} ${styles.stickerTile}`} style={{ background: STICKER_TILE.ticket }}>
                    <StickerIcon name="ticket" size={34} />
                  </span>
                <div className={styles.listItemMain}>
                  <strong>{e.title}</strong>
                  <span>
                    {eventDay(e.event_date, intl)} · {eventTime(e.event_date, intl)}
                    {e.venue_name ? ` · ${e.venue_name}` : ""}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
