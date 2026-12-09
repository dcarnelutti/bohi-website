import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { MonoIcon } from "@/components/SchemeIcon";
import { getI18n } from "@/lib/i18n";
import { getStore, getStoreProducts } from "@/lib/catalog";
import { cityName } from "@/lib/format";
import { VENDORS_URL, mapsUrl } from "@/lib/site";
import { EmptyState, JsonLd, ProductCard, initials } from "@/components/shop/Cards";
import styles from "@/components/shop/shop.module.css";
import { Photo } from "@/components/shop/Photo";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const store = await getStore(id);
  if (!store) return { title: "BohiApp" };
  const city = cityName(store.city);
  const title = `${store.name}${city ? ` · ${city}` : ""} | BohiApp`;
  const description = store.description ?? title;
  const image = store.banner_url ?? store.logo_url;
  return {
    title,
    description,
    alternates: { canonical: `/store/${store.id}` },
    openGraph: { type: "website", title, description, url: `/store/${store.id}`, images: image ? [image] : undefined },
  };
}

export default async function StorePage({ params }: { params: Params }) {
  const { id } = await params;
  const [i18n, store] = await Promise.all([getI18n(), getStore(id)]);
  if (!store) notFound();
  const products = await getStoreProducts(store.id);
  const { m } = i18n;
  const city = cityName(store.city);
  const fullAddress = [store.address, city, store.province, store.postal_code].filter(Boolean);

  return (
    <div className={styles.container}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Store",
          name: store.name,
          description: store.description ?? undefined,
          image: store.logo_url ?? undefined,
          url: `https://bohiapp.com/store/${store.id}`,
          address: store.address
            ? {
                "@type": "PostalAddress",
                streetAddress: store.address,
                addressLocality: city ?? undefined,
                addressRegion: store.province ?? undefined,
                postalCode: store.postal_code ?? undefined,
                addressCountry: "CA",
              }
            : undefined,
          geo:
            store.latitude && store.longitude
              ? { "@type": "GeoCoordinates", latitude: store.latitude, longitude: store.longitude }
              : undefined,
        }}
      />

      <nav className={styles.breadcrumb} aria-label="breadcrumb">
        <Link href="/">{m.nav.home}</Link>
        <ChevronRight size={14} aria-hidden />
        <Link href="/?tab=products">{m.tabs.products}</Link>
        <ChevronRight size={14} aria-hidden />
        <span>{store.name}</span>
      </nav>

      <div className={`${styles.cover} ${store.banner_url ? "" : styles.coverEmpty}`}>{store.banner_url && <Photo src={store.banner_url} />}</div>
      <div className={styles.profileHead}>
        {store.logo_url ? (
          <Photo src={store.logo_url} className={styles.profileAvatar} />
        ) : (
          <span className={`${styles.profileAvatar} ${styles.storeLogoFallback}`} aria-hidden>
            {initials(store.name)}
          </span>
        )}
        <div className={styles.profileName}>
          <h1>{store.name}</h1>
          <div className={styles.detailMeta}>
            {city && (
              <span>
                <MonoIcon name="map-pin" size={15} /> {city}
              </span>
            )}
            <span>
              <MonoIcon name="store" size={15} /> {m.store.pickup}
            </span>
          </div>
        </div>
      </div>

      <div className={styles.twoCol}>
        <div>
          {store.description && <p className={`${styles.prose} ${styles.block}`}>{store.description}</p>}

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h2>{m.store.products}</h2>
            </div>
            {products.length ? (
              <div className={styles.grid}>
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} i18n={i18n} />
                ))}
              </div>
            ) : (
              <EmptyState
                art="shopping-bag"
                {...m.empty.products}
                cta={{ href: VENDORS_URL, label: m.empty.products.cta }}
              />
            )}
          </section>
        </div>

        <aside className={styles.aside}>
          <div className={styles.buyPanel}>
            {fullAddress.length > 0 && (
              <div>
                <h2 className={styles.block} style={{ marginTop: 0, fontSize: 15, fontWeight: 700 }}>
                  {m.store.address}
                </h2>
                <p className={styles.prose} style={{ marginTop: 4 }}>
                  {fullAddress.join(", ")}
                </p>
                <a
                  href={mapsUrl(fullAddress)}
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  style={{ marginTop: 10 }}
                  target="_blank"
                  rel="noopener"
                >
                  <MonoIcon name="navigation" size={15} /> {m.store.directions}
                </a>
              </div>
            )}
            {store.pickup_instructions && (
              <div className={styles.block} style={{ marginTop: 16 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700 }}>{m.store.pickupHow}</h2>
                <p className={styles.prose} style={{ marginTop: 4 }}>
                  {store.pickup_instructions}
                </p>
              </div>
            )}
            {store.accepts_cash && (
              <p style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <MonoIcon name="wallet" size={15} /> {m.store.acceptsCash}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
