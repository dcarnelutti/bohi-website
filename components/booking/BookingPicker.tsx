"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MonoIcon } from "@/components/SchemeIcon";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import { money, minutes } from "@/lib/format";
import { addDays, dayParts, slotTime, todayIn, zoneName } from "@/lib/booking-dates";
import { loginHref } from "@/lib/paths";
import { supabaseBrowser } from "@/lib/supabase-browser";
import shop from "@/components/shop/shop.module.css";
import s from "./booking.module.css";

type Service = { id: string; name: string; description: string | null; price: number; duration_minutes: number; requires_slot: boolean };
type Slot = { slot_start: string; slot_end: string };

/**
 * El calendario de la app (`provider/[id]/book.tsx`) en la web. Los horarios
 * salen de `get_available_slots`, la misma función que la app y que el servidor
 * vuelve a consultar al reservar: lo que se ve aquí es una vista, no una promesa.
 */
export function BookingPicker({
  locale,
  intl,
  providerId,
  providerName,
  timeZone,
  maxDays,
  currency,
  services,
  initialService,
  signedIn,
}: {
  locale: Locale;
  intl: string;
  providerId: string;
  providerName: string;
  timeZone: string;
  maxDays: number;
  currency: string;
  services: Service[];
  initialService: string | null;
  signedIn: boolean;
}) {
  const m = messages[locale].booking;
  const [serviceId, setServiceId] = useState<string | null>(
    initialService && services.some((x) => x.id === initialService)
      ? initialService
      : services.length === 1
        ? services[0].id
        : null,
  );
  // El primer día se calcula en el navegador: en el servidor "hoy" depende de
  // cuándo se armó la página.
  const [today, setToday] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [showZone, setShowZone] = useState(false);
  // Un servicio sin horario (migración 111) se compra sin elegir día ni hora.
  const untimed = services.find((x) => x.id === serviceId)?.requires_slot === false;

  useEffect(() => {
    const t = todayIn(timeZone);
    setToday(t);
    setDay(t);
    setShowZone(Intl.DateTimeFormat().resolvedOptions().timeZone !== timeZone);
  }, [timeZone]);

  const days = useMemo(() => (today ? Array.from({ length: maxDays }, (_, i) => addDays(today, i)) : []), [today, maxDays]);

  const load = useCallback(() => {
    if (!serviceId || !day || untimed) return;
    let cancelled = false;
    setSlots(null);
    setFailed(false);
    supabaseBrowser()
      .rpc("get_available_slots", { p_provider_id: providerId, p_service_id: serviceId, p_date: day })
      .then(({ data, error }: { data: unknown; error: unknown }) => {
        if (cancelled) return;
        if (error) {
          setFailed(true);
          setSlots([]);
          return;
        }
        // Un horario que ya empezó no se ofrece aunque la función lo devuelva.
        const now = Date.now();
        setSlots(((data ?? []) as Slot[]).filter((x) => Date.parse(x.slot_start) > now));
      });
    return () => {
      cancelled = true;
    };
  }, [providerId, serviceId, day, untimed]);

  useEffect(() => load(), [load]);

  const checkoutHref = (slot: Slot | null) => {
    const q = new URLSearchParams(slot ? { service: serviceId!, start: slot.slot_start, end: slot.slot_end } : { service: serviceId! });
    const href = `/provider/${providerId}/checkout?${q}`;
    // Mirar horarios no pide cuenta; reservar sí. Después de entrar vuelve aquí mismo.
    return signedIn ? href : loginHref(href);
  };

  return (
    <div className={s.steps}>
      <section className={s.step} aria-labelledby="pick-service">
        <h2 id="pick-service">{m.chooseService}</h2>
        <div className={s.options} role="radiogroup" aria-labelledby="pick-service">
          {services.map((svc) => (
            <label key={svc.id} className={s.option}>
              <input
                type="radio"
                name="service"
                value={svc.id}
                checked={serviceId === svc.id}
                onChange={() => setServiceId(svc.id)}
              />
              <span className={s.optionMain}>
                <strong>{svc.name}</strong>
                {svc.requires_slot === false ? (
                  <span>
                    <MonoIcon name="message" size={12} style={{ display: "inline", verticalAlign: "-1px" }} />{" "}
                    {m.noSlotTag}
                  </span>
                ) : (
                  <span>
                    <MonoIcon name="clock" size={12} style={{ display: "inline", verticalAlign: "-1px" }} />{" "}
                    {minutes(svc.duration_minutes, locale)}
                  </span>
                )}
                {svc.description && <span>{svc.description}</span>}
              </span>
              <span className={s.optionPrice}>{money(svc.price, currency)}</span>
            </label>
          ))}
        </div>
      </section>

      {untimed ? (
        <section className={s.step} aria-labelledby="untimed-title">
          <h2 id="untimed-title">{m.untimedTitle}</h2>
          <p className={s.muted} style={{ marginBottom: 16 }}>{m.untimedBody(providerName)}</p>
          {!signedIn && <p className={s.muted} style={{ marginBottom: 12 }}>{m.signInToBuy}</p>}
          <Link href={checkoutHref(null)} className={shop.btnPrimary} prefetch={false}>
            {m.untimedContinue}
          </Link>
        </section>
      ) : (
        <>
          <section className={s.step} aria-labelledby="pick-day">
            <h2 id="pick-day">{m.chooseDay}</h2>
            <div className={s.days}>
              {days.map((d) => {
                const p = dayParts(d, intl);
                return (
                  <button
                    key={d}
                    type="button"
                    className={s.day}
                    aria-pressed={day === d}
                    aria-label={new Date(`${d}T12:00:00Z`).toLocaleDateString(intl, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                    onClick={() => setDay(d)}
                  >
                    <span>{p.weekday}</span>
                    <strong>{p.day}</strong>
                    <span>{p.month}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className={s.step} aria-labelledby="pick-slot" aria-live="polite">
            <h2 id="pick-slot">{m.availableSlots}</h2>
            {!signedIn && <p className={s.muted} style={{ marginBottom: 12 }}>{m.signInToBook}</p>}
            {!serviceId ? (
              <p className={s.muted}>{m.chooseService}</p>
            ) : slots === null ? (
              <p className={s.muted} aria-busy="true">
                {m.loadingSlots}
              </p>
            ) : failed ? (
              <p className={s.muted}>
                {m.slotsFailed}{" "}
                <button type="button" className={s.slot} style={{ minHeight: 0, padding: "4px 10px" }} onClick={load}>
                  {m.retry}
                </button>
              </p>
            ) : slots.length === 0 ? (
              <p className={s.muted}>{m.noSlots}</p>
            ) : (
              <div className={s.slots}>
                {slots.map((slot) => (
                  <Link key={slot.slot_start} href={checkoutHref(slot)} className={s.slot} prefetch={false}>
                    {slotTime(slot.slot_start, intl, timeZone)}
                  </Link>
                ))}
              </div>
            )}
            {showZone && <p className={s.zone}>{m.timesIn(zoneName(intl, timeZone))}</p>}
          </section>
        </>
      )}
    </div>
  );
}
