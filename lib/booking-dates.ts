// Fechas de las citas. Todo en la zona horaria del PROVEEDOR, como
// `get_available_slots`: quien reserva desde otra zona igual ve el día y la hora
// del lugar de la cita. Sirve en el servidor y en el navegador.

/** "YYYY-MM-DD" de hoy en la zona dada. */
export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Suma días a un "YYYY-MM-DD" sin pasar por la zona del navegador. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function isDay(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** "YYYY-MM-DD" de un instante, visto en la zona dada. */
export function dayOf(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** Partes para la tira de días: "vie", "5", "dic". */
export function dayParts(day: string, intl: string) {
  const [y, m, d] = day.split("-").map(Number);
  // Mediodía UTC: ningún huso lo corre de día al formatear en UTC.
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return {
    weekday: dt.toLocaleDateString(intl, { weekday: "short", timeZone: "UTC" }),
    day: String(d),
    month: dt.toLocaleDateString(intl, { month: "short", timeZone: "UTC" }),
  };
}

export function slotTime(iso: string, intl: string, timeZone: string): string {
  return new Date(iso).toLocaleTimeString(intl, { hour: "numeric", minute: "2-digit", timeZone });
}

/** "viernes, 5 de diciembre, 3:00 p. m." */
export function slotWhen(iso: string, intl: string, timeZone?: string): string {
  return new Date(iso).toLocaleString(intl, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
}

/** "hora de las Montañas" / "Mountain Time", para avisar en qué zona están los horarios. */
export function zoneName(intl: string, timeZone: string): string {
  try {
    const part = new Intl.DateTimeFormat(intl, { timeZone, timeZoneName: "longGeneric" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}
