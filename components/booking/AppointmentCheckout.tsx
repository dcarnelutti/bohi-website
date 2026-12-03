"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Lock } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { money } from "@/lib/format";
import { bookInPerson, releaseHold, startCardBooking, type BookingInput } from "@/lib/booking-actions";
import { loginHref } from "@/lib/paths";
import shop from "@/components/shop/shop.module.css";
import acc from "@/components/account/account.module.css";
import s from "./booking.module.css";

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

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
  slotStart: string;
  slotEnd: string;
  price: number;
  currency: string;
  payment: { card: boolean; inPerson: boolean };
  defaults: { name: string; email: string; phone: string; hasPush: boolean };
}) {
  const m = messages[locale].booking;
  const router = useRouter();
  const amount = money(price, currency);
  const here = `/provider/${providerId}/checkout?${new URLSearchParams({ service: serviceId, start: slotStart, end: slotEnd })}`;
  const back = `/provider/${providerId}/book?service=${serviceId}`;

  const [name, setName] = useState(defaults.name);
  const [email, setEmail] = useState(defaults.email);
  const [phone, setPhone] = useState(defaults.phone);
  const [notes, setNotes] = useState("");
  // Como en la app: 30 minutos por defecto, pero solo si el recordatorio puede llegar.
  const [reminder, setReminder] = useState<10 | 30 | 60 | null>(defaults.hasPush ? 30 : null);
  const [mode, setMode] = useState<"card" | "in_person">(payment.card ? "card" : "in_person");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; slotTaken?: boolean } | null>(null);
  const [hold, setHold] = useState<Hold | null>(null);

  const input = (): BookingInput => ({ serviceId, slotStart, slotEnd, name, email, phone, notes, reminder });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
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
      <PaymentStep
        locale={locale}
        hold={hold}
        amount={amount}
        providerId={providerId}
        providerName={providerName}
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
          <div className={acc.field}>
            <label htmlFor="bk-notes">{m.notesOptional}</label>
            <textarea id="bk-notes" className={acc.input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
          </div>
        </div>
      </section>

      {defaults.hasPush && (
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
                <span>{m.payCardSub}</span>
              </span>
            </label>
            <label className={s.option}>
              <input type="radio" name="pay" checked={mode === "in_person"} onChange={() => setMode("in_person")} />
              <span className={s.optionMain}>
                <strong>{m.payOnSite}</strong>
                <span>{m.payOnSiteSub(amount)}</span>
              </span>
            </label>
          </div>
        </section>
      )}
      {!payment.card && payment.inPerson && (
        <section className={s.step}>
          <h2>{m.payOnSite}</h2>
          <p className={s.muted}>{m.payOnSiteSub(amount)}</p>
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
        {busy ? m.processing : mode === "card" ? m.continueToPay : m.bookOnSite}
      </button>
    </form>
  );
}

/**
 * Segundo paso: el Payment Element cargado sobre la cuenta conectada del
 * proveedor. El client secret de un direct charge solo vale en ese contexto,
 * igual que en la app con `initStripe({ stripeAccountId })`.
 */
function PaymentStep({
  locale,
  hold,
  amount,
  providerId,
  providerName,
  onBack,
}: {
  locale: Locale;
  hold: Hold;
  amount: string;
  providerId: string;
  providerName: string;
  onBack: () => void;
}) {
  const m = messages[locale].booking;
  const stripePromise = useMemo(
    () => (PUBLISHABLE_KEY ? loadStripe(PUBLISHABLE_KEY, { stripeAccount: hold.stripeAccountId }) : null),
    [hold.stripeAccountId],
  );

  if (!stripePromise) {
    return (
      <div role="alert" className={acc.error}>
        {m.paymentLoadFailed}
      </div>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret: hold.clientSecret,
        locale: locale === "es" ? "es-419" : "en",
        appearance: {
          theme: "stripe",
          variables: {
            colorPrimary: "#B84515",
            colorText: "#2d1f0e",
            borderRadius: "10px",
            fontSizeBase: "16px",
          },
        },
      }}
    >
      <PaymentForm locale={locale} hold={hold} amount={amount} providerId={providerId} providerName={providerName} onBack={onBack} />
    </Elements>
  );
}

function PaymentForm({
  locale,
  hold,
  amount,
  providerId,
  providerName,
  onBack,
}: {
  locale: Locale;
  hold: Hold;
  amount: string;
  providerId: string;
  providerName: string;
  onBack: () => void;
}) {
  const m = messages[locale].booking;
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const booked = `/provider/${providerId}/booked?appointment=${hold.appointmentId}`;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || busy) return;
    setBusy(true);
    setError(null);
    const { error: payError, paymentIntent } = await stripe.confirmPayment({
      elements,
      // Solo los métodos que necesitan salir del sitio (bancos, por ejemplo)
      // usan esta dirección; con tarjeta se vuelve aquí mismo.
      confirmParams: { return_url: `${window.location.origin}${booked}` },
      redirect: "if_required",
    });
    if (payError) {
      // Un rechazo de tarjeta no suelta el horario: la persona puede corregir y
      // volver a intentar con el mismo cobro.
      setError(payError.type === "card_error" || payError.type === "validation_error" ? (payError.message ?? m.paymentFailed) : m.paymentFailed);
      setBusy(false);
      return;
    }
    if (paymentIntent && (paymentIntent.status === "succeeded" || paymentIntent.status === "processing")) {
      router.push(booked);
      return;
    }
    setError(m.paymentFailed);
    setBusy(false);
  }

  return (
    <form className={s.steps} onSubmit={pay}>
      <section className={s.step}>
        <h2>{m.pay(amount)}</h2>
        <div className={s.payBox}>
          <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs" }} />
          <p className={s.secure}>
            <Lock size={14} aria-hidden />
            <span>
              {m.payingTo(providerName)} {m.holdNote}
            </span>
          </p>
        </div>
      </section>
      <div aria-live="polite">
        {error && (
          <div role="alert" className={acc.error}>
            {error}
          </div>
        )}
      </div>
      <button
        type="submit"
        className={`${shop.btnPrimary} ${shop.btnBlock} ${busy || !ready ? acc.btnBusy : ""}`}
        disabled={!stripe || !ready || busy}
      >
        {busy ? m.processing : m.pay(amount)}
      </button>
      <button type="button" className={acc.textButton} onClick={onBack} disabled={busy} style={{ alignSelf: "center" }}>
        {m.changeDetails}
      </button>
    </form>
  );
}
