"use client";

import { createBrowserClient } from "@supabase/ssr";

let client: ReturnType<typeof createBrowserClient> | null = null;

/**
 * Cliente del navegador, con la misma sesión que el servidor (las cookies).
 * Lo usan el carrito y los favoritos, que escriben directo en `carts` y
 * `wishlists` como hace la app: la RLS solo deja tocar las filas propias.
 */
export function supabaseBrowser() {
  if (!client) {
    client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  }
  return client;
}
