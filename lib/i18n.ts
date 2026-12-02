import { cookies, headers } from "next/headers";
import { messages, type Messages } from "./messages";

export type Locale = "es" | "en";

// La misma cookie que usan los portales y la misma clave que guarda la app en
// AsyncStorage, para que la elección de idioma signifique lo mismo en todos lados.
export const LOCALE_COOKIE = "bohi_locale";

/**
 * Español por defecto. Solo pasa a inglés si la persona lo eligió (cookie) o si
 * el navegador pone el inglés primero. Los buscadores casi nunca mandan
 * Accept-Language, así que indexan la versión en español.
 */
export async function getLocale(): Promise<Locale> {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (saved === "es" || saved === "en") return saved;
  const accept = (await headers()).get("accept-language") ?? "";
  return /^en\b/i.test(accept.trim()) ? "en" : "es";
}

export type I18n = {
  locale: Locale;
  /** Para Intl: fechas y montos. Igual que la app (`es-CA` / `en-CA`). */
  intl: string;
  m: Messages;
};

export async function getI18n(): Promise<I18n> {
  const locale = await getLocale();
  return { locale, intl: locale === "en" ? "en-CA" : "es-CA", m: messages[locale] };
}
