import "server-only";
import { cache } from "react";
import { supabase } from "./supabase";

// Todo lo de aquí se lee con la clave anónima, igual que la portada de la app
// (`supabasePublic`). Las columnas son las mismas que pide la app: los teléfonos,
// correos y datos de Stripe están cerrados para `anon` por permisos de columna,
// y pedirlos hace fallar la consulta entera.

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;

/**
 * Solo para la vista previa de la rama en la LAN: muestra también tiendas,
 * productos y proveedores inactivos, para poder revisar el diseño con la
 * tienda de demostración. Producción nunca define esta variable.
 */
export const SHOW_INACTIVE = process.env.CATALOG_SHOW_INACTIVE === "1";

// ── Tipos ─────────────────────────────────────────────────────────────

export type StoreSummary = {
  id: string;
  name: string;
  slug: string | null;
  logo_url: string | null;
  banner_url: string | null;
  city: string | null;
};

export type StoreDetail = StoreSummary & {
  description: string | null;
  address: string | null;
  province: string | null;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
  pickup_instructions: string | null;
  accepts_cash: boolean | null;
  is_active: boolean;
};

export type ProductSummary = {
  id: string;
  title: string;
  price: number;
  images: string[] | null;
  store_id: string;
  country_origin: string | null;
  store: { id: string; name: string; logo_url: string | null } | null;
};

export type ProductDetail = ProductSummary & {
  description: string | null;
  category: string | null;
  stock: number | null;
  is_active: boolean;
  preorder_enabled: boolean | null;
  preorder_deadline: string | null;
  preorder_payment: string | null;
  preorder_note: string | null;
};

export type Service = {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  duration_minutes: number;
  /** false = se compra sin elegir horario (migración 111). */
  requires_slot?: boolean;
  sort_order: number;
};

export type ProviderSummary = {
  id: string;
  full_name: string;
  company: string | null;
  category: string | null;
  category_slug: string | null;
  specialty: string | null;
  city: string | null;
  avatar_url: string | null;
  rating: number | null;
  review_count: number | null;
  is_verified: boolean | null;
  services: Service[];
};

export type ProviderDetail = ProviderSummary & {
  banner_url: string | null;
  bio: string | null;
  languages: string[] | null;
  website_url: string | null;
  booking_enabled: boolean | null;
  booking_currency: string | null;
  is_active: boolean;
};

export type ProviderReview = {
  id: string;
  rating: number;
  body: string | null;
  created_at: string;
};

export type ProviderCategory = {
  slug: string;
  name_es: string;
  name_en: string;
  sort_order: number;
};

export type EventSummary = {
  id: string;
  title: string;
  subtitle: string | null;
  event_type: string;
  venue_name: string | null;
  city: string | null;
  event_date: string;
  price_from: number | null;
  price_to: number | null;
  currency: string | null;
  image_url: string | null;
  listing_only: boolean | null;
};

export type TicketType = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string | null;
  quantity_total: number | null;
  quantity_sold: number | null;
  sale_starts_at: string | null;
  sale_ends_at: string | null;
  is_active: boolean;
  sort_order: number;
};

export type EventDetail = EventSummary & {
  venue_address: string | null;
  doors_open: string | null;
  description: string | null;
  tags: string[] | null;
  organizer: string | null;
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
  ticket_types: TicketType[];
};

// ── Columnas ──────────────────────────────────────────────────────────

const STORE_SUMMARY = "id, name, slug, logo_url, banner_url, city";
const PRODUCT_SUMMARY =
  "id, title, price, images, store_id, country_origin, store:stores!inner(id, name, logo_url, is_active)";
// La FK va cualificada: desde la migración 052 hay dos relaciones entre
// service_providers y provider_services, y sin nombre PostgREST responde PGRST201.
const PROVIDER_SUMMARY = `
  id, full_name, company, category, category_slug, specialty, city, avatar_url,
  rating, review_count, is_verified,
  services:provider_services!provider_services_provider_id_fkey (id, name, price, duration_minutes, requires_slot, sort_order)`;
const EVENT_SUMMARY =
  "id, title, subtitle, event_type, venue_name, city, event_date, price_from, price_to, currency, image_url, listing_only";

// ── Helpers ───────────────────────────────────────────────────────────

function sortServices<T extends { services: Service[] | null }>(p: T): T {
  return { ...p, services: [...(p.services ?? [])].sort((a, b) => a.sort_order - b.sort_order) };
}

function stripStoreFlag(row: Record<string, unknown>): ProductSummary {
  const store = row.store as { id: string; name: string; logo_url: string | null } | null;
  return {
    ...(row as unknown as ProductSummary),
    store: store ? { id: store.id, name: store.name, logo_url: store.logo_url } : null,
  };
}

function logError(where: string, error: { message: string } | null) {
  if (error) console.error(`[catalog] ${where}: ${error.message}`);
}

/** URL pública de una imagen por defecto (bucket `defaults`). */
function defaultsUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/defaults/${path}`;
}

// ── Imágenes por defecto ─────────────────────────────────────────────

/** `scope:key` → URL. Las mismas que usa la app cuando falta la foto. */
export const getDefaultImages = cache(async (): Promise<Map<string, string>> => {
  const { data, error } = await supabase.from("default_images").select("scope, key, image_path");
  logError("default_images", error);
  const map = new Map<string, string>();
  for (const row of data ?? []) map.set(`${row.scope}:${row.key}`, defaultsUrl(row.image_path));
  return map;
});

// ── Portada ───────────────────────────────────────────────────────────

export const getStores = cache(async (limit = 24): Promise<StoreSummary[]> => {
  let q = supabase.from("stores").select(STORE_SUMMARY).order("name").limit(limit);
  if (!SHOW_INACTIVE) q = q.eq("is_active", true);
  const { data, error } = await q;
  logError("stores", error);
  return (data ?? []) as StoreSummary[];
});

export const getProducts = cache(
  async (opts: { country?: string | null; limit?: number } = {}): Promise<ProductSummary[]> => {
    let q = supabase
      .from("products")
      .select(PRODUCT_SUMMARY)
      .order("created_at", { ascending: false })
      .limit(opts.limit ?? 24);
    if (!SHOW_INACTIVE) q = q.eq("is_active", true).eq("store.is_active", true);
    if (opts.country) q = q.eq("country_origin", opts.country);
    const { data, error } = await q;
    logError("products", error);
    return (data ?? []).map((r) => stripStoreFlag(r as Record<string, unknown>));
  },
);

export const getProviders = cache(async (limit = 48): Promise<ProviderSummary[]> => {
  let q = supabase
    .from("service_providers")
    .select(PROVIDER_SUMMARY)
    .order("rating", { ascending: false })
    .limit(limit);
  if (!SHOW_INACTIVE) q = q.eq("is_active", true);
  const { data, error } = await q;
  logError("providers", error);
  return ((data ?? []) as unknown as ProviderSummary[]).map(sortServices);
});

export const getProviderCategories = cache(async (): Promise<ProviderCategory[]> => {
  const { data, error } = await supabase
    .from("provider_categories")
    .select("slug, name_es, name_en, sort_order")
    .eq("is_active", true)
    .order("sort_order");
  logError("provider_categories", error);
  return (data ?? []) as ProviderCategory[];
});

export const getUpcomingEvents = cache(async (limit = 12): Promise<EventSummary[]> => {
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_SUMMARY)
    .eq("is_active", true)
    .gte("event_date", new Date().toISOString())
    .order("event_date", { ascending: true })
    .limit(limit);
  logError("events", error);
  return (data ?? []) as EventSummary[];
});

// ── Detalle ───────────────────────────────────────────────────────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id que no es uuid haría fallar la consulta con 22P02; mejor un 404 limpio. */
export function isUuid(id: string): boolean {
  return UUID.test(id);
}

export const getStore = cache(async (id: string): Promise<StoreDetail | null> => {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from("stores")
    .select(
      `${STORE_SUMMARY}, description, address, province, postal_code, latitude, longitude, pickup_instructions, accepts_cash, is_active`,
    )
    .eq("id", id)
    .maybeSingle();
  logError("store", error);
  if (!data || (!data.is_active && !SHOW_INACTIVE)) return null;
  return data as StoreDetail;
});

export const getStoreProducts = cache(async (storeId: string): Promise<ProductSummary[]> => {
  let q = supabase.from("products").select(PRODUCT_SUMMARY).eq("store_id", storeId).order("title");
  if (!SHOW_INACTIVE) q = q.eq("is_active", true);
  const { data, error } = await q;
  logError("store products", error);
  return (data ?? []).map((r) => stripStoreFlag(r as Record<string, unknown>));
});

export const getProduct = cache(async (id: string): Promise<ProductDetail | null> => {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from("products")
    .select(
      `${PRODUCT_SUMMARY}, description, category, stock, is_active, preorder_enabled, preorder_deadline, preorder_payment, preorder_note`,
    )
    .eq("id", id)
    .maybeSingle();
  logError("product", error);
  if (!data) return null;
  const storeActive = (data.store as unknown as { is_active: boolean } | null)?.is_active;
  if ((!data.is_active || !storeActive) && !SHOW_INACTIVE) return null;
  return { ...(data as unknown as ProductDetail), ...stripStoreFlag(data as Record<string, unknown>) };
});

export const getProvider = cache(async (id: string): Promise<ProviderDetail | null> => {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from("service_providers")
    .select(
      `${PROVIDER_SUMMARY.replace("sort_order)", "sort_order, description)")},
       banner_url, bio, languages, website_url, booking_enabled, booking_currency, is_active`,
    )
    .eq("id", id)
    .maybeSingle();
  logError("provider", error);
  if (!data) return null;
  const p = data as unknown as ProviderDetail;
  if (!p.is_active && !SHOW_INACTIVE) return null;
  return sortServices(p);
});

export const getProviderReviews = cache(async (providerId: string): Promise<ProviderReview[]> => {
  const { data, error } = await supabase
    .from("provider_reviews")
    .select("id, rating, body, created_at")
    .eq("provider_id", providerId)
    .is("hidden_at", null)
    .order("created_at", { ascending: false })
    .limit(10);
  logError("provider reviews", error);
  return (data ?? []) as ProviderReview[];
});

export const getEvent = cache(async (id: string): Promise<EventDetail | null> => {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from("events")
    .select(
      `${EVENT_SUMMARY}, venue_address, doors_open, description, tags, organizer, latitude, longitude, is_active,
       ticket_types:event_ticket_types (id, name, description, price, currency, quantity_total, quantity_sold, sale_starts_at, sale_ends_at, is_active, sort_order)`,
    )
    .eq("id", id)
    .maybeSingle();
  logError("event", error);
  if (!data || !data.is_active) return null;
  const e = data as unknown as EventDetail;
  return {
    ...e,
    ticket_types: (e.ticket_types ?? [])
      .filter((t) => t.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
  };
});

// ── Búsqueda ──────────────────────────────────────────────────────────
// Las mismas RPC que la búsqueda de la app. Devuelven columnas reducidas.

export type SearchResults = {
  stores: { id: string; name: string; logo_url: string | null; city: string | null }[];
  products: { id: string; title: string; price: number; images: string[] | null; store_id: string; store_name: string | null }[];
  providers: { id: string; full_name: string; company: string | null; category: string | null; specialty: string | null }[];
  events: { id: string; title: string; event_type: string; venue_name: string | null; event_date: string }[];
};

export const search = cache(async (query: string, limit = 12): Promise<SearchResults> => {
  const args = { p_query: query, p_limit: limit, p_offset: 0 };
  const [stores, products, providers, events] = await Promise.all([
    supabase.rpc("search_stores", args),
    supabase.rpc("search_products", args),
    supabase.rpc("search_providers", args),
    supabase.rpc("search_events", args),
  ]);
  logError("search_stores", stores.error);
  logError("search_products", products.error);
  logError("search_providers", providers.error);
  logError("search_events", events.error);
  const results: SearchResults = {
    stores: (stores.data ?? []) as SearchResults["stores"],
    products: (products.data ?? []) as SearchResults["products"],
    providers: (providers.data ?? []) as SearchResults["providers"],
    events: (events.data ?? []) as SearchResults["events"],
  };
  return SHOW_INACTIVE ? withInactive(results, query, limit) : results;
});

/**
 * Solo la vista previa de la LAN (CATALOG_SHOW_INACTIVE). Ahí el inicio muestra
 * la tienda de demostración inactiva, pero las RPC filtran `is_active` dentro de
 * la base, así que la búsqueda no la encontraba. Lo que falta se agrega después
 * de lo que devolvieron las RPC: lo activo sale en el mismo orden que en
 * producción. Es un `ilike` simple (sin similitud ni nombres de servicios).
 */
async function withInactive(results: SearchResults, query: string, limit: number): Promise<SearchResults> {
  // El término va dentro de un filtro `or` de PostgREST, donde comas,
  // paréntesis, comillas y puntos tienen significado: se deja solo texto.
  const safe = query.replace(/[^\p{L}\p{N}\s'-]/gu, " ").replace(/\s+/g, " ").trim();
  if (!safe) return results;
  const like = (cols: string[]) => cols.map((c) => `${c}.ilike."%${safe}%"`).join(",");

  const [products, stores, providers] = await Promise.all([
    supabase
      .from("products")
      .select("id, title, price, images, store_id, store:stores(name)")
      .or(like(["title", "description", "category"]))
      .order("title")
      .limit(limit),
    supabase.from("stores").select("id, name, logo_url, city").or(like(["name", "city"])).order("name").limit(limit),
    supabase
      .from("service_providers")
      .select("id, full_name, company, category, specialty")
      .or(like(["full_name", "company", "specialty", "category"]))
      .order("full_name")
      .limit(limit),
  ]);
  logError("search_inactive_products", products.error);
  logError("search_inactive_stores", stores.error);
  logError("search_inactive_providers", providers.error);

  type ProductRow = Omit<SearchResults["products"][number], "store_name"> & { store: { name: string } | null };
  const productRows = ((products.data ?? []) as unknown as ProductRow[]).map(({ store, ...p }) => ({
    ...p,
    store_name: store?.name ?? null,
  }));

  return {
    ...results,
    products: appendMissing(results.products, productRows, limit),
    stores: appendMissing(results.stores, (stores.data ?? []) as SearchResults["stores"], limit),
    providers: appendMissing(results.providers, (providers.data ?? []) as SearchResults["providers"], limit),
  };
}

function appendMissing<T extends { id: string }>(first: T[], extra: T[], limit: number): T[] {
  const seen = new Set(first.map((r) => r.id));
  return [...first, ...extra.filter((r) => !seen.has(r.id))].slice(0, limit);
}

// ── Sitemap ───────────────────────────────────────────────────────────

export async function getSitemapEntries() {
  const [stores, products, providers, events] = await Promise.all([
    supabase.from("stores").select("id, created_at").eq("is_active", true),
    supabase
      .from("products")
      .select("id, created_at, store:stores!inner(is_active)")
      .eq("is_active", true)
      .eq("store.is_active", true),
    supabase.from("service_providers").select("id, created_at").eq("is_active", true),
    supabase
      .from("events")
      .select("id, created_at")
      .eq("is_active", true)
      .gte("event_date", new Date().toISOString()),
  ]);
  return {
    stores: (stores.data ?? []) as { id: string; created_at: string }[],
    products: (products.data ?? []) as unknown as { id: string; created_at: string }[],
    providers: (providers.data ?? []) as { id: string; created_at: string }[],
    events: (events.data ?? []) as { id: string; created_at: string }[],
  };
}
