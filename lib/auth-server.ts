import "server-only";
import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * El origen con el que llegó la petición, para armar los enlaces de los
 * correos. Detrás del proxy de Coolify `request.url` dice localhost, así que
 * se usa el host reenviado (ver memoria `nextjs-proxy-origin`). Si alguien
 * falsea la cabecera no gana nada: Supabase solo redirige a URLs de su lista.
 */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "bohiapp.com").split(",")[0].trim();
  const local = /^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(host) || host.endsWith(".main");
  const proto = (h.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim();
  return `${proto}://${host}`;
}

/**
 * Adónde mandar a alguien que acaba de entrar. Sin la declaración de mayoría
 * de edad no se puede comprar (Términos, 2026-11), así que se pide antes de
 * seguir, igual que el último paso del onboarding de la app. Cambiar la
 * contraseña no espera por eso.
 */
export async function afterAuthPath(supabase: SupabaseClient, userId: string, next: string): Promise<string> {
  if (next.startsWith("/update-password")) return next;
  const { data } = await supabase.from("users").select("age_confirmed_at").eq("id", userId).maybeSingle();
  if (data?.age_confirmed_at) return next;
  return `/welcome?next=${encodeURIComponent(next)}`;
}
