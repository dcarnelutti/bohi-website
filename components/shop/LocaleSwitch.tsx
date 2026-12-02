"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { saveLocale } from "@/lib/auth-actions";
import styles from "./shop.module.css";

const ONE_YEAR = 60 * 60 * 24 * 365;

export function LocaleSwitch({ locale, label, signedIn }: { locale: "es" | "en"; label: string; signedIn?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function choose(next: "es" | "en") {
    if (next === locale) return;
    // Misma cookie que los portales (`bohi_locale`).
    document.cookie = `bohi_locale=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    // Con sesión, también queda en el perfil: es el idioma de los correos y
    // avisos, igual que cuando se cambia en la app.
    if (signedIn) void saveLocale(next);
    start(() => router.refresh());
  }

  return (
    <div className={styles.locale} role="group" aria-label={label} aria-busy={pending}>
      <button type="button" aria-pressed={locale === "es"} onClick={() => choose("es")} lang="es">
        ES
      </button>
      <button type="button" aria-pressed={locale === "en"} onClick={() => choose("en")} lang="en">
        EN
      </button>
    </div>
  );
}
