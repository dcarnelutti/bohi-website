"use client";

import { useEffect, useState } from "react";
import { slotWhen } from "@/lib/booking-dates";

/**
 * La fecha y hora de una cita, formateada en el navegador.
 *
 * El calendario arma sus horarios en el navegador, y esto tiene que decir lo
 * mismo. El servidor no sirve para eso: su base de husos horarios es más vieja
 * (el contenedor de Node trae 2023c) y no sabe que Alberta pasó a UTC−6 todo el
 * año desde el 1-11-2026, así que mostraría una hora menos que el calendario y
 * que el teléfono del cliente.
 *
 * Sin `timeZone` usa la del navegador: así se muestran las horas de retiro, que
 * el comprador elige en su propio reloj, igual que en la app.
 */
export function SlotWhen({ iso, intl, timeZone }: { iso: string; intl: string; timeZone?: string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => setText(slotWhen(iso, intl, timeZone)), [iso, intl, timeZone]);
  return (
    <time dateTime={iso} style={{ textTransform: "capitalize" }}>
      {text ?? " "}
    </time>
  );
}
