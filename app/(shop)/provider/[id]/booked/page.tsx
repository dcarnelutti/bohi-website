import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n";
import { money } from "@/lib/format";
import { getBookingProvider, getMyAppointment } from "@/lib/booking";
import { releaseHold } from "@/lib/booking-actions";
import { loginHref } from "@/lib/paths";
import { getSessionUser } from "@/lib/supabase-server";
import { APP_STORE_URL } from "@/lib/site";
import { AwaitConfirmation } from "@/components/booking/AwaitConfirmation";
import { SlotWhen } from "@/components/booking/SlotWhen";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/booking/booking.module.css";

type Params = Promise<{ id: string }>;
type Search = Promise<{ appointment?: string; email?: string; redirect_status?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.booking.confirmed} | BohiApp`, robots: { index: false, follow: false } };
}

export default async function BookedPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  const sp = await searchParams;
  const appointmentId = sp.appointment ?? "";
  const user = await getSessionUser();
  if (!user) redirect(loginHref(`/provider/${id}/booked?appointment=${encodeURIComponent(appointmentId)}`));

  const [{ m, intl }, appt, provider] = await Promise.all([getI18n(), getMyAppointment(appointmentId), getBookingProvider(id)]);
  if (!appt || appt.provider_id !== id) notFound();

  const tz = provider?.timezone ?? "America/Edmonton";
  const serviceName = appt.service_name ?? provider?.services.find((x) => x.id === appt.service_id)?.name ?? "";
  const amount = money(appt.price, appt.currency);
  const card = appt.payment_method === "card";
  const paid = appt.status === "paid" || appt.status === "confirmed" || appt.status === "completed";

  // Volvió de un método con redirección (un banco, por ejemplo) y no se pudo
  // cobrar: se suelta el horario en vez de dejarlo retenido media hora.
  let failed = appt.status === "cancelled";
  if (!failed && card && !paid && sp.redirect_status === "failed") {
    await releaseHold(appt.id);
    failed = true;
  }

  const back = `/provider/${id}/book`;
  // Un servicio sin horario (migración 111) se guarda sin hora.
  const untimed = !appt.starts_at;

  if (failed) {
    return (
      <div className={shop.container}>
        <div className={s.done}>
          <img src="/illustrations/warning-sign.svg" alt="" />
          <h1>{m.booking.notCompleted}</h1>
          <p>{untimed ? m.booking.untimedNotCompletedBody : m.booking.notCompletedBody}</p>
          <div className={s.doneActions}>
            <Link href={untimed && appt.service_id ? `${back}?service=${appt.service_id}` : back} className={shop.btnPrimary}>
              {untimed ? m.booking.untimedTryAgain : m.booking.tryAgain}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const waiting = card && !paid;

  return (
    <div className={shop.container}>
      <div className={s.done}>
        <img src={waiting ? "/illustrations/hourglass.svg" : "/illustrations/check-badge.svg"} alt="" />
        <h1>
          {waiting
            ? m.booking.confirming
            : untimed
              ? card
                ? m.booking.requestConfirmed
                : m.booking.requestSent
              : card
                ? m.booking.confirmed
                : m.booking.booked}
        </h1>

        <div className={s.doneCard}>
          {provider && (
            <div className={s.summaryItem}>
              <span>{m.booking.providerLabel}</span>
              <span>{provider.name}</span>
            </div>
          )}
          <div className={s.summaryItem}>
            <span>{m.booking.service}</span>
            <span>{serviceName}</span>
          </div>
          {appt.starts_at ? (
            <div className={s.summaryItem}>
              <span>{m.booking.dateTime}</span>
              <SlotWhen iso={appt.starts_at} intl={intl} timeZone={tz} />
            </div>
          ) : (
            <div className={s.summaryItem}>
              <span>{m.booking.whenLabel}</span>
              <span>{m.booking.untimedWhen}</span>
            </div>
          )}
          <div className={s.summaryTotal}>
            <span>{card ? (paid ? m.booking.paid : m.booking.total) : m.booking.total}</span>
            <strong>{amount}</strong>
          </div>
        </div>

        {waiting ? (
          <AwaitConfirmation waiting={m.booking.confirming} slow={m.booking.confirmingSlow} />
        ) : (
          <>
            {!card && <p>{untimed ? m.booking.paidDirect(amount) : m.booking.paidOnSite(amount)}</p>}
            {untimed && provider && <p>{m.booking.untimedNext(provider.name)}</p>}
            <p>{sp.email === "failed" ? m.booking.emailFailed : m.booking.emailSent}</p>
          </>
        )}
        <p>{m.booking.seeInApp}</p>
        <div className={s.doneActions}>
          <Link href={`/provider/${id}`} className={shop.btnGhost}>
            {m.booking.backToProvider}
          </Link>
          <a href={APP_STORE_URL} className={shop.btnGhost}>
            {m.nav.getApp}
          </a>
        </div>
      </div>
    </div>
  );
}
