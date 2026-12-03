import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Cliente de Supabase con la sesión de quien navega, leída de las cookies.
 *
 * El catálogo NO usa este cliente: sigue con el anónimo de `lib/supabase.ts`,
 * que no depende de quién mira. Este es para lo que es de cada persona (perfil,
 * favoritos, carrito) y lo filtra la RLS igual que en la app.
 *
 * Hay que crear uno por petición: la librería manda las cabeceras de no-caché
 * solo con la primera cookie que escribe cada cliente.
 */
export async function createSupabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Desde un Server Component no se pueden escribir cookies. No pasa
          // nada: el proxy ya renovó la sesión antes de llegar aquí.
        }
      },
    },
  });
}

export type SessionUser = { id: string; email: string | null };

/**
 * Quién está navegando, o null. `getClaims()` valida el JWT con la clave
 * pública del proyecto (ES256) sin ir a la red, así que se puede llamar en cada
 * página. Sin cookies de sesión no hace ninguna consulta.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;
  return { id: data.claims.sub, email };
});

export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  onboarding_completed: boolean | null;
  age_confirmed_at: string | null;
  locale: string | null;
};

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from("users")
    .select("id, email, display_name, onboarding_completed, age_confirmed_at, locale")
    .eq("id", user.id)
    .maybeSingle();
  return (data as Profile | null) ?? null;
});
