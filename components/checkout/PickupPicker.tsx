"use client";

import { useMemo } from "react";
import { MonoIcon } from "@/components/SchemeIcon";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import s from "@/components/booking/booking.module.css";

export type Pickup = { mode: "asap" | "scheduled"; requestedAt: string | null };

// Igual que `PickupScheduler` de la app: 14 días, de 8:00 a 20:00 cada media
// hora, en el reloj de quien compra. Las tiendas no tienen horario cargado, así
// que es una ventana razonable y no una promesa: si no le sirve, la tienda
// propone otra hora.
const DAYS_AHEAD = 14;
const FIRST = 8 * 60;
const LAST = 20 * 60;
const STEP = 30;
const SLOTS = Array.from({ length: (LAST - FIRST) / STEP + 1 }, (_, i) => FIRST + i * STEP);

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function at(day: Date, minutes: number): Date {
  const c = startOfDay(day);
  c.setMinutes(minutes);
  return c;
}

/** El primer horario que todavía no pasó: hoy si queda alguno, si no mañana temprano. */
function firstOpen(): Date {
  const today = startOfDay(new Date());
  const m = SLOTS.find((x) => at(today, x).getTime() > Date.now());
  if (m !== undefined) return at(today, m);
  today.setDate(today.getDate() + 1);
  return at(today, FIRST);
}

export function PickupPicker({
  locale,
  intl,
  value,
  onChange,
  preorder,
}: {
  locale: Locale;
  intl: string;
  value: Pickup;
  onChange: (next: Pickup) => void;
  preorder: boolean;
}) {
  const m = messages[locale].checkout;
  const selected = value.requestedAt ? new Date(value.requestedAt) : null;
  const selectedDay = selected ? startOfDay(selected) : null;

  // Solo se calcula al elegir fecha, que pasa en el navegador: así el servidor
  // (que corre en UTC) nunca arma días que no son los de quien compra.
  const days = useMemo(() => {
    if (value.mode !== "scheduled") return [];
    const today = startOfDay(new Date());
    return Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      return d;
    });
  }, [value.mode]);

  const dayLabel = (d: Date, i: number) => {
    if (i === 0) return m.today;
    if (i === 1) return m.tomorrow;
    return d.toLocaleDateString(intl, { weekday: "short" });
  };

  const pickDay = (d: Date) => {
    // Se conserva la hora elegida; si en ese día ya pasó, se va a la primera libre.
    const minutes = selected ? selected.getHours() * 60 + selected.getMinutes() : FIRST;
    let next = at(d, minutes);
    if (next.getTime() <= Date.now()) {
      const free = SLOTS.find((x) => at(d, x).getTime() > Date.now());
      next = free !== undefined ? at(d, free) : firstOpen();
    }
    onChange({ mode: "scheduled", requestedAt: next.toISOString() });
  };

  const base = selectedDay ?? startOfDay(new Date());

  return (
    <div>
      <div className={s.options} role="radiogroup" aria-label={m.pickupTitle}>
        <label className={s.option}>
          <input type="radio" name="pickup-mode" checked={value.mode === "asap"} onChange={() => onChange({ mode: "asap", requestedAt: null })} />
          <MonoIcon name="clock" size={18} style={{ color: "var(--primary-dark)", flexShrink: 0 }} />
          <span className={s.optionMain}>
            <strong>{m.asap}</strong>
            <span>{preorder ? m.asapHintPreorder : m.asapHint}</span>
          </span>
        </label>
        <label className={s.option}>
          <input
            type="radio"
            name="pickup-mode"
            checked={value.mode === "scheduled"}
            onChange={() => onChange({ mode: "scheduled", requestedAt: firstOpen().toISOString() })}
          />
          <MonoIcon name="calendar" size={18} style={{ color: "var(--primary-dark)", flexShrink: 0 }} />
          <span className={s.optionMain}>
            <strong>{m.pickDate}</strong>
          </span>
        </label>
      </div>

      {value.mode === "scheduled" && (
        <>
          <p className={s.label} id="pickup-day">
            {m.day}
          </p>
          <div className={s.days} role="group" aria-labelledby="pickup-day">
            {days.map((d, i) => (
              <button
                key={d.toISOString()}
                type="button"
                className={s.day}
                aria-pressed={selectedDay?.getTime() === d.getTime()}
                onClick={() => pickDay(d)}
              >
                <span>{dayLabel(d, i)}</span>
                <strong>{d.getDate()}</strong>
              </button>
            ))}
          </div>

          <p className={s.label} id="pickup-time">
            {m.time}
          </p>
          <div className={s.slots} role="group" aria-labelledby="pickup-time">
            {SLOTS.map((x) => {
              const when = at(base, x);
              const past = when.getTime() <= Date.now();
              const on = !past && !!selected && selected.getHours() * 60 + selected.getMinutes() === x;
              return (
                <button
                  key={x}
                  type="button"
                  className={s.slot}
                  aria-pressed={on}
                  disabled={past}
                  onClick={() => onChange({ mode: "scheduled", requestedAt: when.toISOString() })}
                >
                  {when.toLocaleTimeString(intl, { hour: "numeric", minute: "2-digit" })}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
