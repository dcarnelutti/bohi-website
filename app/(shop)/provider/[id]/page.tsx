import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Star } from "lucide-react";
import { MonoIcon } from "@/components/SchemeIcon";
import { getI18n } from "@/lib/i18n";
import { getDefaultImages, getProvider, getProviderReviews } from "@/lib/catalog";
import { cityName, eventDayLong, minutes, money } from "@/lib/format";
import { JsonLd, Rating, initials } from "@/components/shop/Cards";
import { BuyPanel } from "@/components/shop/BuyPanel";
import styles from "@/components/shop/shop.module.css";
import { Photo } from "@/components/shop/Photo";
import { plainUrl } from "@/lib/imageFocus";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const p = await getProvider(id);
  if (!p) return { title: "BohiApp" };
  const name = p.company || p.full_name;
  const city = cityName(p.city);
  const title = `${name}${p.specialty ? ` · ${p.specialty}` : ""}${city ? ` · ${city}` : ""} | BohiApp`;
  const description = p.bio?.trim() || title;
  const image = p.banner_url ?? p.avatar_url;
  return {
    title,
    description,
    alternates: { canonical: `/provider/${p.id}` },
    openGraph: { type: "profile", title, description, url: `/provider/${p.id}`, images: image ? [plainUrl(image)] : undefined },
  };
}

function websiteLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default async function ProviderPage({ params }: { params: Params }) {
  const { id } = await params;
  const [i18n, provider, defaults] = await Promise.all([getI18n(), getProvider(id), getDefaultImages()]);
  if (!provider) notFound();
  const reviews = await getProviderReviews(provider.id);
  const { m, intl, locale } = i18n;
  const name = provider.company || provider.full_name;
  const city = cityName(provider.city);
  const currency = provider.booking_currency ?? "CAD";
  const cover =
    provider.banner_url ??
    (provider.category_slug ? defaults.get(`provider_category:${provider.category_slug}`) : null);
  const safeWebsite = provider.website_url && /^https?:\/\//i.test(provider.website_url) ? provider.website_url : null;
  // Igual que la app: solo se reservan en línea los servicios con precio.
  const canBook = !!provider.booking_enabled && provider.services.some((s) => s.price > 0);

  return (
    <div className={styles.container}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfessionalService",
          name,
          description: provider.bio ?? undefined,
          image: provider.avatar_url ? plainUrl(provider.avatar_url) : undefined,
          url: `https://bohiapp.com/provider/${provider.id}`,
          sameAs: safeWebsite ?? undefined,
          areaServed: city ?? undefined,
          aggregateRating:
            provider.review_count && provider.review_count > 0
              ? { "@type": "AggregateRating", ratingValue: provider.rating, reviewCount: provider.review_count }
              : undefined,
          makesOffer: provider.services.map((s) => ({
            "@type": "Offer",
            price: s.price,
            priceCurrency: currency,
            itemOffered: { "@type": "Service", name: s.name },
          })),
        }}
      />

      <nav className={styles.breadcrumb} aria-label="breadcrumb">
        <Link href="/">{m.nav.home}</Link>
        <ChevronRight size={14} aria-hidden />
        <Link href="/?tab=services">{m.tabs.services}</Link>
        <ChevronRight size={14} aria-hidden />
        <span>{name}</span>
      </nav>

      <div className={`${styles.cover} ${cover ? "" : styles.coverEmpty}`}>{cover && <Photo src={cover} />}</div>
      <div className={styles.profileHead}>
        {provider.avatar_url ? (
          <Photo src={provider.avatar_url} className={styles.profileAvatar} />
        ) : (
          <span className={`${styles.profileAvatar} ${styles.storeLogoFallback}`} aria-hidden>
            {initials(name)}
          </span>
        )}
        <div className={styles.profileName}>
          <h1>{name}</h1>
          <div className={styles.detailMeta}>
            {provider.company && <span>{provider.full_name}</span>}
            {provider.is_verified && (
              <span>
                <MonoIcon name="badge-check" size={15} className={styles.verified} /> {m.card.verified}
              </span>
            )}
            <Rating rating={provider.rating} count={provider.review_count} i18n={i18n} />
          </div>
        </div>
      </div>

      <div className={styles.twoCol}>
        <div>
          <div className={styles.detailMeta} style={{ marginTop: 4 }}>
            {provider.specialty && <span className={styles.pill}>{provider.specialty}</span>}
            {city && (
              <span>
                <MonoIcon name="map-pin" size={15} /> {city}
              </span>
            )}
            {provider.languages?.length ? (
              <span>
                <MonoIcon name="message" size={15} /> {provider.languages.join(", ")}
              </span>
            ) : null}
            {safeWebsite && (
              <a href={safeWebsite} target="_blank" rel="noopener nofollow" style={{ color: "var(--primary-dark)", fontWeight: 700 }}>
                <MonoIcon name="globe" size={15} /> {websiteLabel(safeWebsite)}
              </a>
            )}
          </div>

          {provider.bio && (
            <div className={styles.block}>
              <h2>{m.provider.about}</h2>
              <p className={styles.prose}>{provider.bio.trim()}</p>
            </div>
          )}

          {provider.services.length > 0 && (
            <div className={styles.block}>
              <h2>{m.provider.services}</h2>
              <div className={styles.list}>
                {provider.services.map((s) => (
                  <div key={s.id} className={styles.listItem}>
                    <div className={styles.listItemMain}>
                      <strong>{s.name}</strong>
                      {s.requires_slot === false ? (
                        <span>
                          <MonoIcon name="message" size={12} style={{ display: "inline", verticalAlign: "-1px" }} />{" "}
                          {m.booking.noSlotTag}
                        </span>
                      ) : (
                        <span>
                          <MonoIcon name="clock" size={12} style={{ display: "inline", verticalAlign: "-1px" }} />{" "}
                          {minutes(s.duration_minutes, locale)}
                        </span>
                      )}
                      {s.description && <p>{s.description}</p>}
                    </div>
                    <span className={styles.listItemPrice}>
                      {s.price > 0 ? money(s.price, currency) : m.card.free}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className={styles.block}>
            <h2>{m.provider.reviews}</h2>
            {reviews.length ? (
              <div className={styles.list}>
                {reviews.map((r) => (
                  <div key={r.id} className={styles.review}>
                    <span className={styles.rating} aria-label={`${r.rating}/5`}>
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          size={13}
                          className={i < r.rating ? styles.star : undefined}
                          style={i < r.rating ? undefined : { color: "var(--border-dark)" }}
                          aria-hidden
                        />
                      ))}
                    </span>
                    {r.body && <p>{r.body}</p>}
                    <time dateTime={r.created_at}>{eventDayLong(r.created_at, intl)}</time>
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.prose} style={{ color: "var(--text-secondary)" }}>
                {m.provider.noReviews}
              </p>
            )}
          </div>
        </div>

        <aside className={styles.aside}>
          {canBook ? (
            // Reservar en la web: mismo calendario, mismo cobro y misma cita que en la app.
            <div className={styles.buyPanel}>
              <Link href={`/provider/${provider.id}/book`} className={`${styles.btnPrimary} ${styles.btnBlock}`}>
                <MonoIcon name="calendar-check" light="alpha" size={18} />
                {m.booking.cta}
              </Link>
              <p>{m.booking.alsoInApp}</p>
            </div>
          ) : (
            <BuyPanel i18n={i18n} label={m.buy.book}>
              <p className={styles.notice} style={{ marginTop: 0, marginBottom: 12 }}>
                {m.provider.bookingOff}
              </p>
            </BuyPanel>
          )}
        </aside>
      </div>
    </div>
  );
}
