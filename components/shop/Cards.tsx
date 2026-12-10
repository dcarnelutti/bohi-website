import Link from "next/link";
import { Star } from "lucide-react";
import { MonoIcon } from "@/components/SchemeIcon";
import type { I18n } from "@/lib/i18n";
import type { EventSummary, ProductSummary, ProviderSummary, StoreSummary } from "@/lib/catalog";
import { cityName, eventDay, eventTime, money } from "@/lib/format";
import styles from "./shop.module.css";
import { Photo } from "@/components/shop/Photo";
import { StickerIcon, type StickerName } from "@/components/SchemeIcon";

// Las fotos vienen de Supabase Storage y de lo que suba cada vendedor, así que
// van con <img> y carga diferida en lugar de next/image (que exigiría listar
// cada host remoto).

function Placeholder({ art }: { art: string }) {
  return (
    <div className={styles.cardPlaceholder}>
      <img src={`/illustrations/${art}.svg`} alt="" />
    </div>
  );
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function ProductCard({ product, i18n }: { product: ProductSummary; i18n: I18n }) {
  const image = product.images?.[0];
  return (
    <Link href={`/product/${product.id}`} className={`${styles.card} ${styles.productCard}`}>
      <div className={styles.cardMedia}>
        {image ? <Photo src={image} loading="lazy" /> : <Placeholder art="shopping-bag" />}
      </div>
      <div className={styles.cardBody}>
        <span className={styles.cardTitle}>{product.title}</span>
        {product.store && <span className={styles.cardMeta}>{product.store.name}</span>}
        <span className={styles.cardPrice}>{money(product.price)}</span>
      </div>
    </Link>
  );
}

export function StoreCard({ store }: { store: StoreSummary }) {
  const city = cityName(store.city);
  return (
    <Link href={`/store/${store.id}`} className={`${styles.card} ${styles.storeCard}`}>
      <div className={styles.storeBanner}>
        {store.banner_url && <Photo src={store.banner_url} loading="lazy" />}
      </div>
      {store.logo_url ? (
        <Photo src={store.logo_url} className={styles.storeLogo} loading="lazy" />
      ) : (
        <span className={`${styles.storeLogo} ${styles.storeLogoFallback}`} aria-hidden>
          {initials(store.name)}
        </span>
      )}
      <div className={styles.cardBody}>
        <span className={styles.cardTitle}>{store.name}</span>
        {city && <span className={styles.cardMeta}>{city}</span>}
      </div>
    </Link>
  );
}

export function Rating({
  rating,
  count,
  i18n,
}: {
  rating: number | null;
  count: number | null;
  i18n: I18n;
}) {
  if (!count) return <span className={styles.rating}>{i18n.m.provider.newHere}</span>;
  return (
    <span className={styles.rating}>
      <Star size={13} className={styles.star} aria-hidden />
      {(rating ?? 0).toFixed(1)} · {i18n.m.card.reviews(count)}
    </span>
  );
}

export function ProviderCard({
  provider,
  i18n,
  fallbackImage,
}: {
  provider: ProviderSummary;
  i18n: I18n;
  fallbackImage?: string | null;
}) {
  const { m } = i18n;
  const image = provider.avatar_url ?? fallbackImage;
  const prices = provider.services.map((s) => s.price).filter((p) => p > 0);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const title = provider.company || provider.full_name;
  const subtitle = provider.company ? provider.full_name : provider.specialty;
  return (
    <Link href={`/provider/${provider.id}`} className={`${styles.card} ${styles.providerCard}`}>
      <div className={`${styles.cardMedia} ${styles.cardMediaWide}`}>
        {image ? <Photo src={image} loading="lazy" /> : <Placeholder art="handshake" />}
        {provider.is_verified && (
          <span className={styles.badge}>
            <MonoIcon name="badge-check" size={12} className={styles.verified} />
            {m.card.verified}
          </span>
        )}
      </div>
      <div className={styles.cardBody}>
        <span className={styles.cardTitle}>{title}</span>
        {subtitle && <span className={styles.cardMeta}>{subtitle}</span>}
        <Rating rating={provider.rating} count={provider.review_count} i18n={i18n} />
        {minPrice !== null && (
          <span className={styles.cardPrice}>{m.card.from(money(minPrice))}</span>
        )}
      </div>
    </Link>
  );
}

export function EventCard({
  event,
  i18n,
  fallbackImage,
}: {
  event: EventSummary;
  i18n: I18n;
  fallbackImage?: string | null;
}) {
  const { m, intl } = i18n;
  const image = event.image_url ?? fallbackImage;
  const isFree = !event.price_from || event.price_from === 0;
  const where = [event.venue_name, cityName(event.city)].filter(Boolean).join(" · ");
  return (
    <Link href={`/event/${event.id}`} className={`${styles.card} ${styles.eventCard}`}>
      <div className={`${styles.cardMedia} ${styles.cardMediaWide}`}>
        {image ? <Photo src={image} loading="lazy" /> : <Placeholder art="party-popper" />}
        <span className={`${styles.badge} ${styles.badgeDark}`}>
          <MonoIcon name="calendar" size={12} />
          {eventDay(event.event_date, intl)} · {eventTime(event.event_date, intl)}
        </span>
      </div>
      <div className={styles.cardBody}>
        <span className={styles.cardTitle}>{event.title}</span>
        {where && (
          <span className={styles.cardMeta}>
            <MonoIcon name="map-pin" size={12} style={{ display: "inline", verticalAlign: "-1px" }} />{" "}
            {where}
          </span>
        )}
        <span className={styles.cardPrice}>
          {isFree || event.listing_only
            ? m.card.free
            : m.card.from(money(event.price_from!, event.currency ?? "CAD"))}
        </span>
      </div>
    </Link>
  );
}

export function EmptyState({
  art,
  title,
  body,
  cta,
  large,
}: {
  art: StickerName;
  title: string;
  body: string;
  cta?: { href: string; label: string };
  large?: boolean;
}) {
  return (
    <div className={`${styles.empty} ${large ? styles.emptyLarge : ""}`}>
      {/* Como los estados vacíos de la app: el sticker solo, sin ficha. */}
      <StickerIcon name={art} />
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
        {cta && <a href={cta.href}>{cta.label}</a>}
      </div>
    </div>
  );
}

export function Section({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2>{title}</h2>
        {href && linkLabel && <Link href={href}>{linkLabel}</Link>}
      </div>
      {children}
    </section>
  );
}

/** Datos estructurados para buscadores (schema.org). */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // El JSON se arma en el servidor con datos de la base; `<` escapado para
      // que un texto con "</script>" no cierre la etiqueta.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
