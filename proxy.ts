import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Renueva la sesión de Supabase antes de que la página la lea. Los Server
 * Components no pueden escribir cookies, así que si el token venció, el único
 * lugar para cambiarlo por uno nuevo es aquí.
 *
 * No es un control de acceso: cada página de cuenta comprueba la sesión por su
 * cuenta (`getSessionUser`).
 */
export async function proxy(request: NextRequest) {
  // Sin cookies de Supabase no hay sesión que renovar. Así los invitados y los
  // buscadores no pagan nada extra en cada página del catálogo.
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Una respuesta que trae cookies de sesión nunca debe quedar en una caché
        // compartida: le serviría el token de una persona a otra.
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|\\.well-known/|illustrations/|flags/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
