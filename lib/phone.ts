// Teléfonos de Norteamérica, con la misma regla que la app (`shopflow/lib/validation.ts`):
// 10 dígitos, o 11 si empieza con 1. Se guardan en E.164.

const digits = (phone: string) => phone.replace(/\D/g, "");

export function isValidPhone(phone: string): boolean {
  const d = digits(phone);
  return d.length === 10 || (d.length === 11 && d.startsWith("1"));
}

export function toE164(phone: string): string | null {
  const d = digits(phone);
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith("1")) return `+${d}`;
  return null;
}

/** (587) 555-1234 para mostrar; si no es un número de 10 dígitos, lo deja como vino. */
export function formatPhone(phone?: string | null): string {
  if (!phone) return "";
  const d = digits(phone);
  const ten = d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
  if (ten.length !== 10) return phone;
  return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`;
}
