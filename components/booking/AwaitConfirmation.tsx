"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import s from "./booking.module.css";

/**
 * Mientras el webhook de Stripe no pase la cita a 'paid', la página se vuelve a
 * pedir al servidor cada pocos segundos. Suele tardar uno o dos; si se demora
 * más, se deja de insistir y se explica que llega por correo.
 */
export function AwaitConfirmation({ waiting, slow }: { waiting: string; slow: string }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const giveUp = tries >= 15;

  useEffect(() => {
    if (giveUp) return;
    const t = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, 2000);
    return () => clearTimeout(t);
  }, [tries, giveUp, router]);

  return (
    <div role="status" aria-live="polite" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      {!giveUp && <span className={s.spinner} aria-hidden />}
      <p>{giveUp ? slow : waiting}</p>
    </div>
  );
}
