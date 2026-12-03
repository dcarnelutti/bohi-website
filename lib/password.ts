import "server-only";
import { createHash } from "node:crypto";

/**
 * La misma revisión que hace la app al registrarse (`shopflow/lib/hibp.ts`):
 * ¿apareció esta contraseña en una filtración conocida? Por k-anonimato solo
 * sale el comienzo del hash, nunca la contraseña.
 *
 * Si el servicio no responde, deja pasar: una caída ajena no debe impedir
 * crear una cuenta.
 */
export async function isPasswordPwned(password: string): Promise<boolean> {
  try {
    const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const text = await res.text();
    return text.split("\n").some((line) => line.split(":")[0].trim().toUpperCase() === suffix);
  } catch {
    return false;
  }
}
