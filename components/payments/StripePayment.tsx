"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { MonoIcon } from "@/components/SchemeIcon";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { money } from "@/lib/format";
import shop from "@/components/shop/shop.module.css";
import acc from "@/components/account/account.module.css";
import s from "@/components/booking/booking.module.css";

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

/**
 * El Payment Element cargado sobre la cuenta conectada del comerciante (el
 * proveedor o la tienda). El client secret de un direct charge solo vale en ese
 * contexto, igual que en la app con `initStripe({ stripeAccountId })`.
 *
 * Sirve para citas y pedidos: los dos crean el cobro en el servidor, guardan la
 * fila como 'pending' y esperan al webhook. Aquí solo se confirma el pago y se
 * lleva a la persona a `donePath`, que es la página que espera esa confirmación.
 */
export function StripePayment({
  locale,
  clientSecret,
  stripeAccountId,
  amount,
  note,
  donePath,
  backLabel,
  onBack,
}: {
  locale: Locale;
  clientSecret: string;
  stripeAccountId: string;
  /**
   * El monto estimado, ya formateado. Se reemplaza por el del cobro real apenas
   * Stripe lo devuelve: el servidor pudo aplicar crédito o redondear distinto.
   */
  amount: string;
  /** Debajo del formulario: quién cobra y qué pasa mientras tanto. */
  note: React.ReactNode;
  /** A dónde ir al terminar; también la vuelta de los métodos con redirección. */
  donePath: string;
  backLabel: string;
  onBack: () => void;
}) {
  const m = messages[locale].booking;
  const stripePromise = useMemo(
    () => (PUBLISHABLE_KEY ? loadStripe(PUBLISHABLE_KEY, { stripeAccount: stripeAccountId }) : null),
    [stripeAccountId],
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
        clientSecret,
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
      <PaymentForm
        locale={locale}
        clientSecret={clientSecret}
        amount={amount}
        note={note}
        donePath={donePath}
        backLabel={backLabel}
        onBack={onBack}
      />
    </Elements>
  );
}

function PaymentForm({
  locale,
  clientSecret,
  amount,
  note,
  donePath,
  backLabel,
  onBack,
}: {
  locale: Locale;
  clientSecret: string;
  amount: string;
  note: React.ReactNode;
  donePath: string;
  backLabel: string;
  onBack: () => void;
}) {
  const m = messages[locale].booking;
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exact, setExact] = useState<string | null>(null);
  const shown = exact ?? amount;

  // Lo que se va a cobrar de verdad, leído del cobro y no calculado aquí.
  useEffect(() => {
    if (!stripe) return;
    let cancelled = false;
    stripe
      .retrievePaymentIntent(clientSecret)
      .then(({ paymentIntent }) => {
        if (!cancelled && paymentIntent) setExact(money(paymentIntent.amount / 100, paymentIntent.currency.toUpperCase()));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [stripe, clientSecret]);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || busy) return;
    setBusy(true);
    setError(null);
    const { error: payError, paymentIntent } = await stripe.confirmPayment({
      elements,
      // Solo los métodos que necesitan salir del sitio (bancos, por ejemplo)
      // usan esta dirección; con tarjeta se vuelve aquí mismo.
      confirmParams: { return_url: `${window.location.origin}${donePath}` },
      redirect: "if_required",
    });
    if (payError) {
      // Un rechazo de tarjeta no cancela nada: la persona puede corregir y
      // volver a intentar con el mismo cobro.
      setError(payError.type === "card_error" || payError.type === "validation_error" ? (payError.message ?? m.paymentFailed) : m.paymentFailed);
      setBusy(false);
      return;
    }
    if (paymentIntent && (paymentIntent.status === "succeeded" || paymentIntent.status === "processing")) {
      router.push(donePath);
      return;
    }
    setError(m.paymentFailed);
    setBusy(false);
  }

  return (
    <form className={s.steps} onSubmit={pay}>
      <section className={s.step}>
        <h2>{m.pay(shown)}</h2>
        <div className={s.payBox}>
          <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs" }} />
          <p className={s.secure}>
            <MonoIcon name="lock" size={14} />
            <span>{note}</span>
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
        {busy ? m.processing : m.pay(shown)}
      </button>
      <button type="button" className={acc.textButton} onClick={onBack} disabled={busy} style={{ alignSelf: "center" }}>
        {backLabel}
      </button>
    </form>
  );
}
