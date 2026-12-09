import type { Metadata } from "next";
import Link from "next/link";
import { getI18n, type I18n } from "@/lib/i18n";
import {
  getDefaultImages,
  getProducts,
  getProviderCategories,
  getProviders,
  getStores,
  getUpcomingEvents,
  type ProviderSummary,
} from "@/lib/catalog";
import {
  COUNTRIES,
  ORGANIZER_MAILTO,
  PROVIDERS_URL,
  VENDORS_URL,
  countryByCode,
  parseTab,
  type Tab,
} from "@/lib/site";
import {
  EmptyState,
  EventCard,
  JsonLd,
  ProductCard,
  ProviderCard,
  Section,
  StoreCard,
} from "@/components/shop/Cards";
import { AppBand, BusinessBand } from "@/components/shop/Chrome";
import styles from "@/components/shop/shop.module.css";
import { StickerIcon, type StickerName } from "@/components/SchemeIcon";
import { STICKER_TILE } from "@/lib/schemeIcons";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// Las variantes con ?tab= y ?country= son filtros de la misma portada: la
// canónica es siempre "/".
export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return {
    title: m.meta.homeTitle,
    description: m.meta.homeDescription,
    alternates: { canonical: "/" },
    openGraph: { title: m.meta.homeTitle, description: m.meta.homeDescription, url: "/" },
  };
}

// Los mismos stickers que la fila de categorías del inicio de la app, cada uno en su ficha de color.
const TABS: { id: Tab; art: StickerName }[] = [
  { id: "all", art: "home" },
  { id: "products", art: "basket" },
  { id: "services", art: "calendar" },
  { id: "events", art: "ticket" },
];

function tabHref(tab: Tab, country?: string | null) {
  const p = new URLSearchParams();
  if (tab !== "all") p.set("tab", tab);
  if (country) p.set("country", country);
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const i18n = await getI18n();
  const { m, locale } = i18n;
  const sp = await searchParams;
  const tab = parseTab(sp.tab);
  const country = countryByCode(typeof sp.country === "string" ? sp.country : null);
  // Elegir un país es filtrar productos: desde "Todo" lleva a la pestaña de productos.
  const effectiveTab: Tab = country && tab === "all" ? "products" : tab;

  const wants = (t: Tab) => effectiveTab === "all" || effectiveTab === t;

  const [defaults, stores, products, providers, categories, events] = await Promise.all([
    getDefaultImages(),
    wants("products") ? getStores() : Promise.resolve([]),
    wants("products") ? getProducts({ country: country?.origin ?? null, limit: effectiveTab === "all" ? 12 : 48 }) : Promise.resolve([]),
    wants("services") ? getProviders() : Promise.resolve([]),
    wants("services") ? getProviderCategories() : Promise.resolve([]),
    wants("events") ? getUpcomingEvents(effectiveTab === "all" ? 8 : 24) : Promise.resolve([]),
  ]);

  const providerImage = (p: ProviderSummary) =>
    p.category_slug ? defaults.get(`provider_category:${p.category_slug}`) : null;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "BohiApp",
          url: "https://bohiapp.com",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://bohiapp.com/search?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        }}
      />

      <section className={styles.hero}>
        <div className={`${styles.container} ${styles.heroInner}`}>
          <div className={styles.heroText}>
            <h1>
              {m.hero.title} <span className={styles.heroHighlight}>{m.hero.highlight}</span>
            </h1>
            <p>{m.hero.body}</p>
          </div>
          <div className={styles.heroArt} aria-hidden>
            <img src="/illustrations/arepa.svg" alt="" style={{ left: 0, top: 30, width: 120 }} />
            <img src="/illustrations/ticket.svg" alt="" style={{ left: 120, top: 0, width: 96 }} />
            <img src="/illustrations/scissors.svg" alt="" style={{ left: 150, top: 92, width: 88 }} />
          </div>
        </div>
      </section>

      <div className={styles.container}>
        <nav className={styles.tabs} aria-label={m.tabs.all}>
          {TABS.map((t) => (
            <Link
              key={t.id}
              href={tabHref(t.id)}
              className={styles.tab}
              aria-current={effectiveTab === t.id ? "page" : undefined}
            >
              <span className={styles.tabTile} style={{ background: STICKER_TILE[t.art] }}>
                <StickerIcon name={t.art} size={24} />
              </span>
              {m.tabs[t.id]}
            </Link>
          ))}
        </nav>

        {wants("products") && (
          <div className={styles.chips} aria-label={m.home.countries}>
            <Link
              href={tabHref(effectiveTab === "all" ? "all" : "products")}
              className={`${styles.chip} ${styles.chipAll}`}
              aria-current={!country ? "true" : undefined}
            >
              {m.home.allCountries}
            </Link>
            {COUNTRIES.map((c) => (
              <Link
                key={c.code}
                href={tabHref("products", c.code)}
                className={styles.chip}
                aria-current={country?.code === c.code ? "true" : undefined}
              >
                <img src={`/flags/${c.code}.svg`} alt="" className={styles.flag} />
                {c[locale]}
              </Link>
            ))}
          </div>
        )}

        {effectiveTab === "all" && (
          <AllTab
            i18n={i18n}
            stores={stores}
            products={products}
            providers={providers}
            events={events}
            providerImage={providerImage}
            eventImage={(t) => defaults.get(`event_type:${t}`)}
          />
        )}

        {effectiveTab === "products" && (
          <>
            {!country && (
              <Section title={m.home.stores}>
                {stores.length ? (
                  <div className={styles.row}>
                    {stores.map((s) => (
                      <StoreCard key={s.id} store={s} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    art="store"
                    {...m.empty.stores}
                    cta={{ href: VENDORS_URL, label: m.empty.stores.cta }}
                  />
                )}
              </Section>
            )}
            <Section title={country ? m.home.productsFrom(country[locale]) : m.home.products}>
              {products.length ? (
                <div className={styles.grid}>
                  {products.map((p) => (
                    <ProductCard key={p.id} product={p} i18n={i18n} />
                  ))}
                </div>
              ) : country ? (
                <EmptyState
                  art="shopping-bag"
                  {...m.empty.productsCountry}
                  cta={{ href: tabHref("products"), label: m.empty.productsCountry.cta }}
                />
              ) : (
                <EmptyState
                  art="shopping-bag"
                  {...m.empty.products}
                  cta={{ href: VENDORS_URL, label: m.empty.products.cta }}
                />
              )}
            </Section>
          </>
        )}

        {effectiveTab === "services" && (
          <ServicesByCategory
            i18n={i18n}
            providers={providers}
            categories={categories}
            providerImage={providerImage}
          />
        )}

        {effectiveTab === "events" && (
          <Section title={m.home.events}>
            {events.length ? (
              <div className={styles.grid}>
                {events.map((e) => (
                  <EventCard
                    key={e.id}
                    event={e}
                    i18n={i18n}
                    fallbackImage={defaults.get(`event_type:${e.event_type}`)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                art="party-popper"
                {...m.empty.events}
                cta={{ href: ORGANIZER_MAILTO, label: m.empty.events.cta }}
              />
            )}
          </Section>
        )}

        <AppBand i18n={i18n} />
        <BusinessBand i18n={i18n} />
      </div>
    </>
  );
}

function AllTab({
  i18n,
  stores,
  products,
  providers,
  events,
  providerImage,
  eventImage,
}: {
  i18n: I18n;
  stores: Awaited<ReturnType<typeof getStores>>;
  products: Awaited<ReturnType<typeof getProducts>>;
  providers: ProviderSummary[];
  events: Awaited<ReturnType<typeof getUpcomingEvents>>;
  providerImage: (p: ProviderSummary) => string | null | undefined;
  eventImage: (type: string) => string | null | undefined;
}) {
  const { m } = i18n;
  return (
    <>
      <Section title={m.home.stores} href={stores.length ? tabHref("products") : undefined} linkLabel={m.home.seeAll}>
        {stores.length ? (
          <div className={styles.row}>
            {stores.map((s) => (
              <StoreCard key={s.id} store={s} />
            ))}
          </div>
        ) : (
          <EmptyState art="store" {...m.empty.stores} cta={{ href: VENDORS_URL, label: m.empty.stores.cta }} />
        )}
      </Section>

      {products.length > 0 && (
        <Section title={m.home.products} href={tabHref("products")} linkLabel={m.home.seeAll}>
          <div className={styles.row}>
            {products.map((p) => (
              <ProductCard key={p.id} product={p} i18n={i18n} />
            ))}
          </div>
        </Section>
      )}

      <Section
        title={m.home.services}
        href={providers.length ? tabHref("services") : undefined}
        linkLabel={m.home.seeAll}
      >
        {providers.length ? (
          <div className={styles.row}>
            {providers.slice(0, 12).map((p) => (
              <ProviderCard key={p.id} provider={p} i18n={i18n} fallbackImage={providerImage(p)} />
            ))}
          </div>
        ) : (
          <EmptyState
            art="handshake"
            {...m.empty.services}
            cta={{ href: PROVIDERS_URL, label: m.empty.services.cta }}
          />
        )}
      </Section>

      <Section title={m.home.events} href={events.length ? tabHref("events") : undefined} linkLabel={m.home.seeAll}>
        {events.length ? (
          <div className={styles.row}>
            {events.map((e) => (
              <EventCard key={e.id} event={e} i18n={i18n} fallbackImage={eventImage(e.event_type)} />
            ))}
          </div>
        ) : (
          <EmptyState
            art="party-popper"
            {...m.empty.events}
            cta={{ href: ORGANIZER_MAILTO, label: m.empty.events.cta }}
          />
        )}
      </Section>
    </>
  );
}

function ServicesByCategory({
  i18n,
  providers,
  categories,
  providerImage,
}: {
  i18n: I18n;
  providers: ProviderSummary[];
  categories: Awaited<ReturnType<typeof getProviderCategories>>;
  providerImage: (p: ProviderSummary) => string | null | undefined;
}) {
  const { m, locale } = i18n;
  if (!providers.length) {
    return (
      <Section title={m.home.services}>
        <EmptyState
          art="handshake"
          {...m.empty.services}
          cta={{ href: PROVIDERS_URL, label: m.empty.services.cta }}
        />
      </Section>
    );
  }
  // Una sección por categoría, en el orden de `provider_categories`, como la
  // portada de la app. Las categorías sin proveedores no se muestran.
  const bySlug = new Map<string, ProviderSummary[]>();
  for (const p of providers) {
    const key = p.category_slug ?? "_";
    bySlug.set(key, [...(bySlug.get(key) ?? []), p]);
  }
  const ordered = [
    ...categories.filter((c) => bySlug.has(c.slug)).map((c) => ({
      key: c.slug,
      title: locale === "en" ? c.name_en : c.name_es,
    })),
    ...[...bySlug.keys()]
      .filter((k) => !categories.some((c) => c.slug === k))
      .map((k) => ({ key: k, title: bySlug.get(k)![0].category ?? m.home.services })),
  ];
  return (
    <>
      {ordered.map((c) => (
        <Section key={c.key} title={c.title}>
          <div className={styles.grid}>
            {bySlug.get(c.key)!.map((p) => (
              <ProviderCard key={p.id} provider={p} i18n={i18n} fallbackImage={providerImage(p)} />
            ))}
          </div>
        </Section>
      ))}
    </>
  );
}
