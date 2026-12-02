import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n";
import { SHOW_INACTIVE, type ProductSummary } from "@/lib/catalog";
import { createSupabaseServer, getSessionUser } from "@/lib/supabase-server";
import { EmptyState, ProductCard } from "@/components/shop/Cards";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/account/account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.favorites.title} | BohiApp`, robots: { index: false } };
}

type Row = {
  product: (ProductSummary & { is_active: boolean; store: (ProductSummary["store"] & { is_active: boolean }) | null }) | null;
};

// Los mismos favoritos de la app (tabla `wishlists`), los más nuevos primero.
export default async function FavoritesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Ffavorites");
  const i18n = await getI18n();
  const { m } = i18n;

  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from("wishlists")
    .select(
      "created_at, product:products(id, title, price, images, store_id, country_origin, is_active, store:stores(id, name, logo_url, is_active))",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const products = ((data ?? []) as unknown as Row[])
    .map((r) => r.product)
    .filter((p): p is NonNullable<Row["product"]> => !!p && (SHOW_INACTIVE || (p.is_active && !!p.store?.is_active)));

  return (
    <div className={shop.container}>
      <div className={s.pageHead}>
        <h1>{m.favorites.title}</h1>
      </div>
      {products.length ? (
        <div className={shop.grid} style={{ marginBottom: 56 }}>
          {products.map((p) => (
            <ProductCard key={p.id} product={p} i18n={i18n} />
          ))}
        </div>
      ) : (
        <div style={{ marginBottom: 56 }}>
          <EmptyState art="heart" large {...m.favorites.empty} cta={{ href: "/?tab=products", label: m.favorites.empty.cta }} />
        </div>
      )}
    </div>
  );
}
