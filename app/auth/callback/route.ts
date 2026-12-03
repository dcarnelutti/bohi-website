import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { afterAuthPath } from "@/lib/auth-server";
import { safeNext } from "@/lib/paths";
import { createSupabaseServer } from "@/lib/supabase-server";

/**
 * Aquí aterrizan los enlaces de los correos de Supabase (confirmar la cuenta,
 * recuperar la contraseña). Cambia el `code` por una sesión y sigue.
 *
 * Las redirecciones son relativas a propósito: detrás de Coolify `request.url`
 * dice localhost:3000 (memoria `nextjs-proxy-origin`).
 *
 * Con PKCE el enlace solo funciona en el navegador donde se pidió. Si alguien
 * se registra en la compu y abre el correo en el teléfono, el cambio falla,
 * pero la cuenta igual quedó confirmada: Supabase la confirma antes de
 * redirigir. Por eso el error lleva al login con un mensaje que lo explica.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const code = params.get("code");

  if (code) {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) redirect(await afterAuthPath(supabase, data.user.id, next));
  }

  const back = next.startsWith("/update-password") ? "/reset?error=link" : `/login?error=link&next=${encodeURIComponent(next)}`;
  redirect(back);
}
