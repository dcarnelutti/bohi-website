export const SITE_URL = "https://bohiapp.com";

export const APP_STORE_URL = "https://apps.apple.com/app/id6772028681";

// Portales públicos. Organizadores no tiene despliegue público todavía: a quien
// organiza eventos se le atiende por correo.
export const VENDORS_URL = "https://vendors.bohiapp.com";
export const PROVIDERS_URL = "https://provider.bohiapp.com";
export const ORGANIZER_MAILTO =
  "mailto:hola@bohiapp.com?subject=Quiero%20organizar%20eventos%20en%20BohiApp";

// `origin` es el valor tal cual se guarda en `products.country_origin` (en
// inglés, como en la app: shopflow/components/home/CountryCarousel.tsx).
export const COUNTRIES: { code: string; origin: string; es: string; en: string }[] = [
  { code: "ve", origin: "Venezuela", es: "Venezuela", en: "Venezuela" },
  { code: "co", origin: "Colombia", es: "Colombia", en: "Colombia" },
  { code: "mx", origin: "Mexico", es: "México", en: "Mexico" },
  { code: "pe", origin: "Peru", es: "Perú", en: "Peru" },
  { code: "sv", origin: "El Salvador", es: "El Salvador", en: "El Salvador" },
  { code: "ar", origin: "Argentina", es: "Argentina", en: "Argentina" },
  { code: "cl", origin: "Chile", es: "Chile", en: "Chile" },
  { code: "cu", origin: "Cuba", es: "Cuba", en: "Cuba" },
  { code: "do", origin: "Dominican Republic", es: "Rep. Dominicana", en: "Dominican Rep." },
  { code: "gt", origin: "Guatemala", es: "Guatemala", en: "Guatemala" },
  { code: "ec", origin: "Ecuador", es: "Ecuador", en: "Ecuador" },
  { code: "pr", origin: "Puerto Rico", es: "Puerto Rico", en: "Puerto Rico" },
  { code: "br", origin: "Brazil", es: "Brasil", en: "Brazil" },
  { code: "es", origin: "Spain", es: "España", en: "Spain" },
  { code: "cr", origin: "Costa Rica", es: "Costa Rica", en: "Costa Rica" },
  { code: "pa", origin: "Panama", es: "Panamá", en: "Panama" },
  { code: "hn", origin: "Honduras", es: "Honduras", en: "Honduras" },
  { code: "ni", origin: "Nicaragua", es: "Nicaragua", en: "Nicaragua" },
  { code: "bo", origin: "Bolivia", es: "Bolivia", en: "Bolivia" },
  { code: "py", origin: "Paraguay", es: "Paraguay", en: "Paraguay" },
  { code: "uy", origin: "Uruguay", es: "Uruguay", en: "Uruguay" },
];

export function countryByCode(code: string | null | undefined) {
  if (!code) return null;
  return COUNTRIES.find((c) => c.code === code.toLowerCase()) ?? null;
}

export function countryByOrigin(origin: string | null | undefined) {
  if (!origin) return null;
  return COUNTRIES.find((c) => c.origin === origin) ?? null;
}

export type Tab = "all" | "products" | "services" | "events";

export function parseTab(value: string | string[] | undefined): Tab {
  return value === "products" || value === "services" || value === "events" ? value : "all";
}

/** Google Maps sin clave: abre la búsqueda de la dirección. */
export function mapsUrl(parts: (string | null | undefined)[]): string {
  const q = parts.filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
