import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { MonoIcon } from "@/components/SchemeIcon";
import { getI18n } from "@/lib/i18n";
import { getProduct, getStoreProducts } from "@/lib/catalog";
import { eventDayLong, money } from "@/lib/format";
import { countryByOrigin } from "@/lib/site";
import { JsonLd, ProductCard, initials } from "@/components/shop/Cards";
import { AddToCart } from "@/components/cart/AddToCart";
import { FavoriteButton } from "@/components/cart/FavoriteButton";
import type { CartProduct } from "@/lib/cart";
import { createSupabaseServer, getSessionUser } from "@/lib/supabase-server";
import styles from "@/components/shop/shop.module.css";
import account from "@/components/account/account.module.css";
import { Photo } from "@/components/shop/Photo";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) return { title: "BohiApp" };
  const title = `${product.title}${product.store ? ` · ${product.store.name}` : ""} | BohiApp`;
  const description = product.description ?? title;
  return {
    title,
    description,
    alternates: { canonical: `/product/${product.id}` },
    openGraph: {
      type: "website",
      title,
      description,
      url: `/product/${product.id}`,
      images: product.images?.length ? [product.images[0]] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { id } = await params;
  const [i18n, product] = await Promise.all([getI18n(), getProduct(id)]);
  if (!product) notFound();
  const { m, intl, locale } = i18n;
  const [moreAll, user] = await Promise.all([getStoreProducts(product.store_id), getSessionUser()]);
  const more = moreAll.filter((p) => p.id !== product.id).slice(0, 8);
  const favorite = user ? await isFavorite(user.id, product.id) : false;
  const country = countryByOrigin(product.country_origin);
  const images = product.images ?? [];
  const soldOut = product.stock !== null && product.stock <= 0 && !product.preorder_enabled;
  // La instantánea que guarda el carrito, con las mismas claves que guarda la app.
  const snapshot: CartProduct = {
    id: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    images: images,
    category: product.category,
    stock: product.stock,
    store_id: product.store_id,
    is_active: product.is_active,
    country_origin: product.country_origin,
    preorder_enabled: product.preorder_enabled,
    preorder_deadline: product.preorder_deadline,
    preorder_payment: product.preorder_payment,
    preorder_note: product.preorder_note,
  };

  return (
    <div className={styles.container}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          description: product.description ?? undefined,
          image: images.length ? images : undefined,
          category: product.category ?? undefined,
          countryOfOrigin: product.country_origin ?? undefined,
          brand: product.store ? { "@type": "Brand", name: product.store.name } : undefined,
          offers: {
            "@type": "Offer",
            price: product.price,
            priceCurrency: "CAD",
            availability: soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
            url: `https://bohiapp.com/product/${product.id}`,
            seller: product.store ? { "@type": "Organization", name: product.store.name } : undefined,
          },
        }}
      />

      <nav className={styles.breadcrumb} aria-label="breadcrumb">
        <Link href="/">{m.nav.home}</Link>
        <ChevronRight size={14} aria-hidden />
        {product.store ? (
          <Link href={`/store/${product.store.id}`}>{product.store.name}</Link>
        ) : (
          <Link href="/?tab=products">{m.tabs.products}</Link>
        )}
        <ChevronRight size={14} aria-hidden />
        <span>{product.title}</span>
      </nav>

      <div className={styles.detail}>
        <div className={styles.gallery}>
          <div className={styles.galleryMain}>
            {images[0] ? (
              <Photo src={images[0]} alt={product.title} />
            ) : (
              <div className={styles.cardPlaceholder}>
                <img src="/illustrations/shopping-bag.svg" alt="" />
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className={styles.galleryThumbs}>
              {images.slice(1).map((src) => (
                <Photo key={src} src={src} loading="lazy" />
              ))}
            </div>
          )}
        </div>

        <div className={styles.detailInfo}>
          <div className={account.titleRow}>
            <h1>{product.title}</h1>
            <FavoriteButton locale={locale} productId={product.id} userId={user?.id ?? null} initial={favorite} />
          </div>
          <p className={styles.detailPrice}>{money(product.price)}</p>
          <div className={styles.detailMeta}>
            {country && (
              <span>
                <img src={`/flags/${country.code}.svg`} alt="" className={styles.flag} />
                {m.product.origin}: {country[locale]}
              </span>
            )}
            {product.category && <span className={`${styles.pill} ${styles.pillMuted}`}>{product.category}</span>}
            {product.preorder_enabled && <span className={styles.pill}>{m.product.preorder}</span>}
          </div>

          {product.store && (
            <div className={styles.block}>
              <Link href={`/store/${product.store.id}`} className={styles.sellerLink}>
                {product.store.logo_url ? (
                  <Photo src={product.store.logo_url} />
                ) : (
                  <span className={styles.storeLogoFallback} aria-hidden>
                    {initials(product.store.name)}
                  </span>
                )}
                <div>
                  <span>{m.product.soldBy}</span>
                  <strong>{product.store.name}</strong>
                </div>
              </Link>
            </div>
          )}

          <div className={styles.buyPanel}>
            {soldOut && (
              <p className={styles.notice} style={{ marginTop: 0, marginBottom: 12 }}>
                <MonoIcon name="package" size={18} /> {m.product.outOfStock}
              </p>
            )}
            {product.preorder_enabled && product.preorder_deadline && (
              <p className={styles.notice} style={{ marginTop: 0, marginBottom: 12 }}>
                <MonoIcon name="clock" size={18} />
                {m.product.preorderUntil(eventDayLong(product.preorder_deadline, intl))}
              </p>
            )}
            <AddToCart locale={locale} product={snapshot} disabled={soldOut} />
            <p>{m.cart.addNote}</p>
          </div>

          {(product.description || product.preorder_note) && (
            <div className={styles.block}>
              <h2>{m.product.description}</h2>
              {product.description && <p className={styles.prose}>{product.description}</p>}
              {product.preorder_note && (
                <p className={styles.prose} style={{ marginTop: 8 }}>
                  {product.preorder_note}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {more.length > 0 && product.store && (
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>{m.product.moreFromStore}</h2>
            <Link href={`/store/${product.store.id}`}>{m.product.seeStore}</Link>
          </div>
          <div className={styles.row}>
            {more.map((p) => (
              <ProductCard key={p.id} product={p} i18n={i18n} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

async function isFavorite(userId: string, productId: string): Promise<boolean> {
  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from("wishlists")
    .select("product_id")
    .eq("user_id", userId)
    .eq("product_id", productId)
    .maybeSingle();
  return !!data;
}
