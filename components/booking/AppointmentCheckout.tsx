"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { money } from "@/lib/format";
import { bookInPerson, releaseHold, startCardBooking, type BookingInput } from "@/lib/booking-actions";
import { loginHref } from "@/lib/paths";
import { StripePayment } from "@/components/payments/StripePayment";
import shop from "@/components/shop/shop.module.css";
import acc from "@/components/account/account.module.css";
import s from "./booking.module.css";

type Hold = { appointmentId: string; clientSecret: string; stripeAccountId: string };

export function AppointmentCheckout({
  locale,
  providerId,
  providerName,
  serviceId,
  slotStart,
  slotEnd,
  price,
  currency,
  payment,
  defaults,
}: {
  locale: Locale;
  providerId: string;
  providerName: string;
  serviceId: string;
  /** null en un servicio sin horario (migración 111). */
  slotStart: string | null;
  slotEnd: string | null;
  price: number;
  currency: string;
  payment: { card: boolean; inPerson: boolean };
  defaults: { name: string; email: string; phone: string; hasPush: boolean };
}) {
  const m = messages[locale].booking;
  const router = useRouter();
  const amount = money(price, currency);
  const untimed = !slotStart;
  const here = `/provider/${providerId}/checkout?${new URLSearchParams(
    slotStart && slotEnd ? { service: serviceId, start: slotStart, end: slotEnd } : { service: serviceId },
  )}`;
  const back = `/provider/${providerId}/book?service=${serviceId}`;

  const [name, setName] = useState(defaults.name);
  const [email, setEmail] = useState(defaults.email);
  const [phone, setPhone] = useState(defaults.phone);
  const [notes, setNotes] = useState("");
  // Como en la app: 30 minutos por defecto, pero solo si el recordatorio puede llegar.
  // Sin horario no hay nada que recordar.
  const [reminder, setReminder] = useState<10 | 30 | 60 | null>(defaults.hasPush && !untimed ? 30 : null);
  const [mode, setMode] = useState<"card" | "in_person">(payment.card ? "card" : "in_person");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; slotTaken?: boolean } | null>(null);
  const [hold, setHold] = useState<Hold | null>(null);

  const input = (): BookingInput => ({ serviceId, slotStart, slotEnd, name, email, phone, notes, reminder });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    // Sin horario, lo que escribe la persona es todo lo que tiene el proveedor
    // para trabajar (el servidor también lo exige).
    if (untimed && !notes.trim()) {
      setError({ text: m.requestRequired });
      document.getElementById("bk-notes")?.focus();
      return;
    }
    setBusy(true);
    try {
      const result = mode === "card" ? await startCardBooking(input()) : await bookInPerson(input());
      if (!result.ok) {
        if (result.signedOut) {
          router.push(loginHref(here));
          return;
        }
        if (result.notConnected && payment.inPerson) setMode("in_person");
        setError({ text: result.error, slotTaken: result.slotTaken });
        return;
      }
      if ("clientSecret" in result) {
        setHold(result);
        return;
      }
      const q = new URLSearchParams({ appointment: result.appointmentId });
      if (result.emailFailed) q.set("email", "failed");
      router.push(`/provider/${providerId}/booked?${q}`);
    } catch {
      setError({ text: m.failed });
    } finally {
      setBusy(false);
    }
  }

  async function backToDetails() {
    // Soltar el horario: si la persona cambia de idea, no tiene por qué quedar
    // bloqueado media hora para ella misma ni para nadie.
    const current = hold;
    setHold(null);
    if (current) await releaseHold(current.appointmentId).catch(() => {});
  }

  if (!payment.card && !payment.inPerson) {
    return (
      <div className={s.step}>
        <p className={s.muted}>{m.noPayment}</p>
      </div>
    );
  }

  if (hold) {
    return (
      <StripePayment
        locale={locale}
        clientSecret={hold.clientSecret}
        stripeAccountId={hold.stripeAccountId}
        amount={amount}
        note={untimed ? m.payingTo(providerName) : `${m.payingTo(providerName)} ${m.holdNote}`}
        donePath={`/provider/${providerId}/booked?appointment=${hold.appointmentId}`}
        backLabel={m.changeDetails}
        onBack={backToDetails}
      />
    );
  }

  return (
    <form className={s.steps} onSubmit={onSubmit} noValidate>
      <section className={s.step} aria-labelledby="your-details">
        <h2 id="your-details">{m.yourDetails}</h2>
        <div className={acc.form}>
          <div className={acc.field}>
            <label htmlFor="bk-name">{m.fullName}</label>
            <input id="bk-name" className={acc.input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={120} />
          </div>
          <div className={acc.field}>
            <label htmlFor="bk-email">{m.email}</label>
            <input id="bk-email" type="email" className={acc.input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={200} />
          </div>
          <div className={acc.field}>
            <label htmlFor="bk-phone">{m.phoneOptional}</label>
            <input id="bk-phone" type="tel" className={acc.input} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={40} />
          </div>
          {untimed ? (
            <div className={acc.field}>
              <label htmlFor="bk-notes">{m.requestLabel}</label>
              <textarea
                id="bk-notes"
                className={acc.input}
                rows={5}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={1000}
                required
                aria-describedby="bk-notes-hint"
              />
              <p id="bk-notes-hint" className={acc.hint}>
                {m.requestHint(providerName)}
              </p>
            </div>
          ) : (
            <div className={acc.field}>
              <label htmlFor="bk-notes">{m.notesOptional}</label>
              <textarea id="bk-notes" className={acc.input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
            </div>
          )}
        </div>
      </section>

      {defaults.hasPush && !untimed && (
        <fieldset className={s.step} style={{ border: "1px solid var(--border)" }}>
          <legend style={{ float: "left", width: "100%", padding: 0 }}>
            <h2 style={{ marginBottom: 4 }}>{m.reminderTitle}</h2>
          </legend>
          <p className={acc.hint} style={{ marginBottom: 10, clear: "both" }}>{m.reminderHint}</p>
          <div className={s.reminders}>
            {([null, 10, 30, 60] as const).map((r) => (
              <label key={String(r)} className={s.chip}>
                <input type="radio" name="reminder" checked={reminder === r} onChange={() => setReminder(r)} />
                {r === null ? m.reminderNone : m.reminderOption[r]}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {payment.card && payment.inPerson && (
        <section className={s.step} aria-labelledby="how-to-pay">
          <h2 id="how-to-pay">{m.howToPay}</h2>
          <div className={s.options} role="radiogroup" aria-labelledby="how-to-pay">
            <label className={s.option}>
              <input type="radio" name="pay" checked={mode === "card"} onChange={() => setMode("card")} />
              <span className={s.optionMain}>
                <strong>{m.payCard}</strong>
                <span>{untimed ? m.payCardSubUntimed : m.payCardSub}</span>
              </span>
            </label>
            <label className={s.option}>
              <input type="radio" name="pay" checked={mode === "in_person"} onChange={() => setMode("in_person")} />
              <span className={s.optionMain}>
                <strong>{untimed ? m.payDirect : m.payOnSite}</strong>
                <span>{untimed ? m.payDirectSub(amount) : m.payOnSiteSub(amount)}</span>
              </span>
            </label>
          </div>
        </section>
      )}
      {!payment.card && payment.inPerson && (
        <section className={s.step}>
          <h2>{untimed ? m.payDirect : m.payOnSite}</h2>
          <p className={s.muted}>{untimed ? m.payDirectSub(amount) : m.payOnSiteSub(amount)}</p>
        </section>
      )}

      <div aria-live="polite">
        {error && (
          <div role="alert" className={acc.error}>
            {error.text}
            {error.slotTaken && (
              <>
                {" "}
                <Link href={back}>{m.pickAnother}</Link>
              </>
            )}
          </div>
        )}
      </div>

      <button type="submit" className={`${shop.btnPrimary} ${shop.btnBlock} ${busy ? acc.btnBusy : ""}`} disabled={busy}>
        {busy ? m.processing : mode === "card" ? m.continueToPay : untimed ? m.sendRequest : m.bookOnSite}
      </button>
    </form>
  );
}
