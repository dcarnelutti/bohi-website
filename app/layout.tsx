import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { getLocale } from "@/lib/i18n";
import "./globals.css";

// Manrope es la fuente de marca (design system de Bohi); los portales ya la usan.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Sin metadataBase, Next resuelve las imagenes relativas contra
  // http://localhost:3000 — y eso es literalmente lo que salia en produccion:
  //   <meta property="og:image" content="http://localhost:3000/bohiapp.png">
  // Facebook y X no pueden alcanzar localhost desde sus servidores, asi que la
  // tarjeta se renderizaba sin imagen en todo el sitio.
  metadataBase: new URL("https://bohiapp.com"),
  title: "BohiApp — Tu mercado latino, a un tap de distancia",
  description:
    "Descubre productos, tiendas, eventos y servicios de la comunidad latina. Compra de tiendas locales organizadas por país y cocina, consigue entradas para eventos y reserva servicios — todo en una sola app.",
  openGraph: {
    siteName: "BohiApp",
    title: "BohiApp — Tu mercado latino, a un tap de distancia",
    description:
      "Productos, tiendas, eventos y servicios de la comunidad latina en una sola app.",
    images: ["/bohiapp.png"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={manrope.variable}>
      <body>{children}</body>
    </html>
  );
}
