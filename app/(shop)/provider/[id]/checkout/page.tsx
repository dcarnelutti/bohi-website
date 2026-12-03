import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getI18n } from "@/lib/i18n";
import { money } from "@/lib/format";
import { findSlot, getBookingProvider, getContactDefaults, getPaymentOptions } from "@/lib/booking";
import { loginHref } from "@/lib/paths";
import { getProfile } from "@/lib/supabase-server";
import { AppointmentCheckout } from "@/components/booking/AppointmentCheckout";
import { SlotWhen } from "@/components/booking/SlotWhen";
import { EmptyState } from "@/components/shop/Cards";
import styles from "@/components/shop/shop.module.css";
import acc from "@/components/account/account.module.css";
import s from "@/components/booking/booking.module.css";

type Params = Promise<{ id: string }>;
type Search = Promise<{ service?: string; start?: string; end?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.booking.confirmTitle} | BohiApp`, robots: { index: false, follow: false } };
}

export default async function CheckoutPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  const { service: serviceId = "", start = "", end = "" } = await searchParams;
  const here = `/provider/${id}/checkout?${new URLSearchParams(start ? { service: serviceId, start, end } : { service: serviceId })}`;

  const defaults = await getContactDefaults();
  if (!defaults) redirect(loginHref(here));
  // Igual que en la app: sin la mayoría de edad declarada no se compra.
  const profile = await getProfile();
  if (profile && !profile.age_confirmed_at) redirect(`/welcome?next=${encodeURIComponent(here)}`);

  const [{ m, intl, locale }, provider] = await Promise.all([getI18n(), getBookingProvider(id)]);
  if (!provider) notFound();
  const service = provider.services.find((x) => x.id === serviceId);
  const back = `/provider/${provider.id}/book${service ? `?service=${service.id}` : ""}`;

  // Un servicio sin horario (migración 111) se compra sin elegir hora: no hay
  // nada que revisar.
  const untimed = service?.requires_slot === false;

  // El horario se vuelve a mirar aquí para no mostrar un checkout de algo que
  // ya se ocupó o ya pasó. La garantía real la da el servidor al reservar.
  const slot = service && !untimed && provider.booking_enabled ? await findSlot(provider, service.id, start) : null;
  if (!service || !provider.booking_enabled || (!untimed && !slot)) {
    return (
      <div className={styles.container}>
        <div className={styles.section}>
          <EmptyState art="hourglass" title={m.booking.slotGone} body={m.booking.slotTaken} cta={{ href: back, label: m.booking.pickAnother }} large />
        </div>
      </div>
    );
  }

  const payment = await getPaymentOptions(provider.id);
  const amount = money(service.price, provider.currency);
  // Cancelar o no presentarse no aplica a algo que no tiene hora.
  const hasFees = !untimed && (provider.cancellation_fee !== null || provider.no_show_fee !== null);

  return (
    <div className={styles.container}>
      <div className={acc.pageHead}>
        <Link href={back} className={acc.link} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <ChevronLeft size={16} aria-hidden /> {untimed ? m.booking.chooseService : m.booking.pickAnother}
        </Link>
        <h1 style={{ marginTop: 8 }}>{untimed ? m.booking.confirmRequestTitle : m.booking.confirmTitle}</h1>
        <p>{m.booking.with(provider.name)}</p>
      </div>
      <div className={s.layout}>
        <AppointmentCheckout
          locale={locale}
          providerId={provider.id}
          providerName={provider.name}
          serviceId={service.id}
          slotStart={slot?.start ?? null}
          slotEnd={slot?.end ?? null}
          price={service.price}
          currency={provider.currency}
          payment={payment}
          defaults={defaults}
        />
        <aside className={s.summary} aria-labelledby="summary-title">
          <h2 id="summary-title">{m.booking.summary}</h2>
          <div className={s.summaryItem}>
            <span>{m.booking.service}</span>
            <span>{service.name}</span>
          </div>
          {slot ? (
            <div className={s.summaryItem}>
              <span>{m.booking.dateTime}</span>
              <SlotWhen iso={slot.start} intl={intl} timeZone={provider.timezone} />
            </div>
          ) : (
            <div className={s.summaryItem}>
              <span>{m.booking.whenLabel}</span>
              <span>{m.booking.untimedWhen}</span>
            </div>
          )}
          {hasFees && (
            <p className={s.policy}>
              <strong>{m.booking.cancellationPolicy}</strong>
              {provider.cancellation_fee !== null && <>{m.booking.cancellationFee(money(provider.cancellation_fee, provider.currency))}<br /></>}
              {provider.no_show_fee !== null && m.booking.noShowFee(money(provider.no_show_fee, provider.currency))}
            </p>
          )}
          <div className={s.summaryTotal}>
            <span>{m.booking.total}</span>
            <strong>{amount}</strong>
          </div>
        </aside>
      </div>
    </div>
  );
}
