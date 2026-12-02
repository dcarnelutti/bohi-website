// La comunidad está en Calgary. Sin zona explícita, el servidor de Coolify
// formatea en UTC y un evento de las 7 p. m. aparece a la 1 a. m. del día
// siguiente.
export const TIME_ZONE = "America/Edmonton";

// Los precios van como en la app ("$8.50") en los dos idiomas. Con `es-CA` Intl
// escribe "8,50 $", que es el formato de Quebec y no el de la comunidad.
export function money(amount: number, currency = "CAD"): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
  }).format(amount);
}

export function eventDay(iso: string, intl: string): string {
  return new Date(iso).toLocaleDateString(intl, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  });
}

export function eventDayLong(iso: string, intl: string): string {
  return new Date(iso).toLocaleDateString(intl, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: TIME_ZONE,
  });
}

export function eventTime(iso: string, intl: string): string {
  return new Date(iso).toLocaleTimeString(intl, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  });
}

export function minutes(total: number, locale: "es" | "en"): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  const hours = locale === "en" ? `${h} h` : `${h} h`;
  return m ? `${hours} ${m} min` : hours;
}

/** "CALGARY" → "Calgary". Algunos perfiles guardan la ciudad en mayúsculas. */
export function cityName(city: string | null | undefined): string | null {
  if (!city) return null;
  const c = city.trim();
  if (c !== c.toUpperCase()) return c;
  return c.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (s) => s.toUpperCase());
}
