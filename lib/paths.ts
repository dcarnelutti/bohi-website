/**
 * Adónde volver después de entrar. Solo se aceptan rutas propias: un `next`
 * que venga en la URL podría apuntar a otro sitio (`//malo.com`, `/\malo.com`)
 * y convertir el login en un redireccionador abierto.
 */
export function safeNext(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}

/** `/login?next=…` para volver a esta misma página después de entrar. */
export function loginHref(next: string, path = "/login"): string {
  const safe = safeNext(next);
  return safe === "/" ? path : `${path}?next=${encodeURIComponent(safe)}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}
