import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { MonoIcon } from "@/components/SchemeIcon";
import { getI18n } from "@/lib/i18n";
import { getDefaultImages, getEvent, type TicketType } from "@/lib/catalog";
import { cityName, eventDayLong, eventTime, money } from "@/lib/format";
import { mapsUrl } from "@/lib/site";
import { JsonLd } from "@/components/shop/Cards";
import { BuyPanel } from "@/components/shop/BuyPanel";
import styles from "@/components/shop/shop.module.css";
import { Photo } from "@/components/shop/Photo";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const e = await getEvent(id);
  if (!e) return { title: "BohiApp" };
  const { intl } = await getI18n();
  const title = `${e.title} · ${eventDayLong(e.event_date, intl)} | BohiApp`;
  const description = e.subtitle ?? e.description ?? title;
  return {
    title,
    description,
    alternates: { canonical: `/event/${e.id}` },
    openGraph: { type: "website", title, description, url: `/event/${e.id}`, images: e.image_url ? [e.image_url] : undefined },
  };
}

/** Lo que se puede comprar hoy: activa, dentro de la ventana de venta y con cupo. */
function onSale(t: TicketType, now: Date) {
  if (t.sale_starts_at && new Date(t.sale_starts_at) > now) return false;
  if (t.sale_ends_at && new Date(t.sale_ends_at) < now) return false;
  return true;
}

function remaining(t: TicketType): number | null {
  if (t.quantity_total === null) return null;
  return Math.max(0, t.quantity_total - (t.quantity_sold ?? 0));
}

export default async function EventPage({ params }: { params: Params }) {
  const { id } = await params;
  const [i18n, event, defaults] = await Promise.all([getI18n(), getEvent(id), getDefaultImages()]);
  if (!event) notFound();
  const { m, intl } = i18n;
  const now = new Date();
  const isPast = new Date(event.event_date) < now;
  const tickets = event.ticket_types.filter((t) => onSale(t, now));
  const city = cityName(event.city);
  const image = event.image_url ?? defaults.get(`event_type:${event.event_type}`);
  const typeLabel = m.eventTypes[event.event_type] ?? m.eventTypes.other;
  const place = [event.venue_name, event.venue_address, city].filter(Boolean);
  const anyAvailable = tickets.some((t) => remaining(t) !== 0);

  return (
    <div className={styles.container}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Event",
          name: event.title,
          description: event.description ?? event.subtitle ?? undefined,
          image: image ?? undefined,
          startDate: event.event_date,
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          location: {
            "@type": "Place",
            name: event.venue_name ?? undefined,
            address: {
              "@type": "PostalAddress",
              streetAddress: event.venue_address ?? undefined,
              addressLocality: city ?? undefined,
              addressCountry: "CA",
            },
          },
          organizer: event.organizer ? { "@type": "Organization", name: event.organizer } : undefined,
          isAccessibleForFree: event.listing_only || !event.price_from ? true : undefined,
          offers: tickets.map((t) => ({
            "@type": "Offer",
            name: t.name,
            price: t.price,
            priceCurrency: t.currency ?? event.currency ?? "CAD",
            availability:
              remaining(t) === 0 ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
            url: `https://bohiapp.com/event/${event.id}`,
          })),
        }}
      />

      <nav className={styles.breadcrumb} aria-label="breadcrumb">
        <Link href="/">{m.nav.home}</Link>
        <ChevronRight size={14} aria-hidden />
        <Link href="/?tab=events">{m.tabs.events}</Link>
        <ChevronRight size={14} aria-hidden />
        <span>{event.title}</span>
      </nav>

      <div className={styles.detail}>
        <div className={styles.galleryMain} style={{ aspectRatio: "4 / 3" }}>
          {image ? (
            <Photo src={image} alt={event.title} />
          ) : (
            <div className={styles.cardPlaceholder}>
              <img src="/illustrations/party-popper.svg" alt="" />
            </div>
          )}
        </div>

        <div className={styles.detailInfo}>
          <span className={styles.pill}>{typeLabel}</span>
          <h1 style={{ marginTop: 8 }}>{event.title}</h1>
          {event.subtitle && (
            <p className={styles.prose} style={{ color: "var(--text-secondary)", marginTop: 4 }}>
              {event.subtitle}
            </p>
          )}

          <div className={styles.list} style={{ marginTop: 16 }}>
            <div className={styles.listItem}>
              <MonoIcon name="calendar" size={20} style={{ color: "var(--primary-dark)" }} />
              <div className={styles.listItemMain}>
                <strong>
                  <time dateTime={event.event_date}>{eventDayLong(event.event_date, intl)}</time>
                </strong>
                <span>
                  {eventTime(event.event_date, intl)}
                  {event.doors_open ? ` · ${m.event.doorsOpen(eventTime(event.doors_open, intl))}` : ""}
                </span>
              </div>
            </div>
            {place.length > 0 && (
              <a href={mapsUrl(place)} target="_blank" rel="noopener" className={styles.listItem}>
                <MonoIcon name="map-pin" size={20} style={{ color: "var(--primary-dark)" }} />
                <div className={styles.listItemMain}>
                  <strong>{event.venue_name ?? city}</strong>
                  <span>{[event.venue_address, city].filter(Boolean).join(", ")}</span>
                </div>
                <MonoIcon name="navigation" size={16} label={m.event.directions} style={{ color: "var(--text-secondary)" }} />
              </a>
            )}
          </div>

          {isPast ? (
            <p className={styles.notice} style={{ marginTop: 20 }}>
              <MonoIcon name="clock" size={18} /> {m.event.past}
            </p>
          ) : event.listing_only ? (
            <div className={styles.buyPanel}>
              <p className={styles.notice} style={{ marginTop: 0 }}>
                <MonoIcon name="ticket" size={18} />
                <span>
                  <strong>{m.event.freeEntryTitle}.</strong> {m.event.freeEntryBody}
                </span>
              </p>
            </div>
          ) : (
            <BuyPanel i18n={i18n} label={m.buy.tickets}>
              <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>{m.event.tickets}</h2>
              {tickets.length ? (
                <div className={styles.list} style={{ marginBottom: 12 }}>
                  {tickets.map((t) => {
                    const left = remaining(t);
                    return (
                      <div key={t.id} className={styles.listItem}>
                        <div className={styles.listItemMain}>
                          <strong>{t.name}</strong>
                          {t.description && <p>{t.description}</p>}
                          {left !== null && left <= 20 && (
                            <span>{left === 0 ? m.event.soldOut : m.event.remaining(left)}</span>
                          )}
                        </div>
                        <span className={styles.listItemPrice}>
                          {t.price > 0 ? money(t.price, t.currency ?? event.currency ?? "CAD") : m.card.free}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className={styles.notice} style={{ marginTop: 0, marginBottom: 12 }}>
                  {m.event.noTickets}
                </p>
              )}
              {!anyAvailable && tickets.length > 0 && (
                <p className={styles.notice} style={{ marginTop: 0, marginBottom: 12 }}>
                  {m.event.soldOut}
                </p>
              )}
            </BuyPanel>
          )}

          {event.organizer && (
            <p className={styles.detailMeta} style={{ marginTop: 16 }}>
              {m.event.organizer}: {event.organizer}
            </p>
          )}

          {event.description && (
            <div className={styles.block}>
              <h2>{m.event.about}</h2>
              <p className={styles.prose}>{event.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
