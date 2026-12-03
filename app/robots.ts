import type { MetadataRoute } from "next";
import { SHOW_INACTIVE } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // La vista previa de la rama muestra cosas inactivas: que nadie la indexe.
  if (SHOW_INACTIVE) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // /r/ queda permitido a propósito: Twitterbot respeta robots.txt y sin
    // acceso no arma la tarjeta de los links compartidos.
    // Las páginas de cuenta no tienen nada que indexar (y además llevan noindex).
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/search", "/login", "/signup", "/reset", "/update-password", "/welcome", "/account", "/favorites", "/cart", "/auth/", "/provider/*/book", "/provider/*/checkout", "/provider/*/booked", "/checkout", "/order/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
