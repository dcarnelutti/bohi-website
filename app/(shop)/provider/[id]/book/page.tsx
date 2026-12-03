import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ChevronLeft } from "lucide-react";
import { getI18n } from "@/lib/i18n";
import { getBookingProvider, releaseProviderHolds, sessionAccessToken } from "@/lib/booking";
import { getSessionUser } from "@/lib/supabase-server";
import { BookingPicker } from "@/components/booking/BookingPicker";
import { EmptyState } from "@/components/shop/Cards";
import styles from "@/components/shop/shop.module.css";
import acc from "@/components/account/account.module.css";

type Params = Promise<{ id: string }>;
type Search = Promise<{ service?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const [{ m }, provider] = await Promise.all([getI18n(), getBookingProvider(id)]);
  return {
    title: provider ? `${m.booking.title} · ${provider.name} | BohiApp` : "BohiApp",
    robots: { index: false, follow: true },
  };
}

export default async function BookPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  const { service } = await searchParams;
  const [{ m, intl, locale }, provider, user] = await Promise.all([getI18n(), getBookingProvider(id), getSessionUser()]);
  if (!provider) notFound();

  // Un pago con tarjeta abandonado deja su horario retenido hasta el barrido de
  // 30 minutos. La app pide soltarlos al abrir el calendario; la web también,
  // sin hacer esperar a la página.
  const token = user ? await sessionAccessToken() : null;
  if (token) after(() => releaseProviderHolds(provider.id, token));

  const canBook = provider.booking_enabled && provider.services.length > 0;

  return (
    <div className={styles.container}>
      <div className={acc.pageHead}>
        <Link href={`/provider/${provider.id}`} className={acc.link} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <ChevronLeft size={16} aria-hidden /> {provider.name}
        </Link>
        <h1 style={{ marginTop: 8 }}>{m.booking.title}</h1>
        <p>{m.booking.with(provider.name)}</p>
      </div>
      {canBook ? (
        <div style={{ maxWidth: 720, marginBottom: 56 }}>
          <BookingPicker
            locale={locale}
            intl={intl}
            providerId={provider.id}
            providerName={provider.name}
            timeZone={provider.timezone}
            maxDays={provider.max_advance_days}
            currency={provider.currency}
            services={provider.services}
            initialService={service ?? null}
            signedIn={!!user}
          />
        </div>
      ) : (
        <div className={styles.section}>
          <EmptyState art="calendar" title={m.booking.notEnabled} body={m.booking.alsoInApp} large />
        </div>
      )}
    </div>
  );
}
