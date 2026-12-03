"use server";

import { after } from "next/server";
import { createSupabaseServer, getSessionUser } from "./supabase-server";
import { isUuid } from "./catalog";
import { isValidEmail } from "./paths";
import { getI18n } from "./i18n";

// Las citas se crean igual que en la app: el servidor arma la fila y el precio.
// La web solo manda referencias (servicio y horario) y los datos de contacto,
// que son palabras de la persona y no hechos sobre la reserva.

export type BookingInput = {
  serviceId: string;
  /** null en un servicio sin horario (migración 111): el servidor lo decide por el servicio. */
  slotStart: string | null;
  slotEnd: string | null;
  name: string;
  email: string;
  phone: string;
  notes: string;
  reminder: 10 | 30 | 60 | null;
};

type Failure = {
  ok: false;
  error: string;
  slotTaken?: boolean;
  notConnected?: boolean;
  signedOut?: boolean;
  needsNotes?: boolean;
};

export type CardStart =
  | { ok: true; appointmentId: string; clientSecret: string; stripeAccountId: string }
  | Failure;

export type InPersonResult = { ok: true; appointmentId: string; emailFailed: boolean } | Failure;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

function validate(input: BookingInput, m: Awaited<ReturnType<typeof getI18n>>["m"]["booking"]): BookingInput | Failure {
  const name = String(input.name ?? "").trim().slice(0, 120);
  const email = String(input.email ?? "").trim().slice(0, 200);
  const hasSlot = !!input.slotStart;
  if (!isUuid(String(input.serviceId)) || (hasSlot && (Number.isNaN(Date.parse(input.slotStart!)) || Number.isNaN(Date.parse(String(input.slotEnd)))))) {
    return { ok: false, error: m.failed };
  }
  if (!name) return { ok: false, error: m.nameRequired };
  if (!isValidEmail(email)) return { ok: false, error: m.emailInvalid };
  const reminder = [10, 30, 60].includes(Number(input.reminder)) ? (Number(input.reminder) as 10 | 30 | 60) : null;
  return {
    ...input,
    slotStart: hasSlot ? input.slotStart : null,
    slotEnd: hasSlot ? input.slotEnd : null,
    name,
    email,
    phone: String(input.phone ?? "").trim().slice(0, 40),
    notes: String(input.notes ?? "").trim().slice(0, 1000),
    reminder,
  };
}

/** El access token de la sesión, para llamar funciones fuera del ciclo de la petición. */
async function accessToken(db: Awaited<ReturnType<typeof createSupabaseServer>>): Promise<string | null> {
  const { data } = await db.auth.getSession();
  return data.session?.access_token ?? null;
}

async function callFunction(name: string, token: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { status: res.status, data };
}

/**
 * Pago con tarjeta, primer paso: `create-appointment-payment-intent` revisa el
 * precio y el horario, crea el cobro EN la cuenta del proveedor y guarda la cita
 * como 'pending', lo que reserva el horario mientras la persona paga. El
 * webhook de Stripe la pasa a 'paid'; la web nunca declara nada pagado.
 */
export async function startCardBooking(input: BookingInput): Promise<CardStart> {
  const { m } = await getI18n();
  const valid = validate(input, m.booking);
  if ("ok" in valid) return valid;
  const user = await getSessionUser();
  const db = await createSupabaseServer();
  const token = user ? await accessToken(db) : null;
  if (!token) return { ok: false, error: m.booking.failed, signedOut: true };

  const { status, data } = await callFunction("create-appointment-payment-intent", token, {
    serviceId: valid.serviceId,
    slotStart: valid.slotStart,
    customerName: valid.name,
    customerEmail: valid.email,
    customerPhone: valid.phone || null,
    notes: valid.notes || null,
    reminderMinutes: valid.reminder,
  });

  if (status === 200 && data?.clientSecret && data.appointmentId && data.stripeAccountId) {
    return {
      ok: true,
      appointmentId: String(data.appointmentId),
      clientSecret: String(data.clientSecret),
      stripeAccountId: String(data.stripeAccountId),
    };
  }
  console.error("[booking] create-appointment-payment-intent", status, data?.error ?? data);
  if (status === 401) return { ok: false, error: m.booking.failed, signedOut: true };
  if (data?.code === "PROVIDER_NOT_CONNECTED") return { ok: false, error: m.booking.notConnected, notConnected: true };
  if (data?.code === "NOTES_REQUIRED") return { ok: false, error: m.booking.requestRequired, needsNotes: true };
  if (status === 409) return { ok: false, error: m.booking.slotTaken, slotTaken: true };
  return { ok: false, error: m.booking.failed };
}

/**
 * Soltar el horario de un pago con tarjeta que no se terminó (la persona volvió
 * a sus datos o el pago falló). Si nadie lo suelta, lo libera el barrido de 30
 * minutos de `expire_stale_appointment_holds`; esto solo lo adelanta.
 */
export async function releaseHold(appointmentId: string): Promise<void> {
  if (!isUuid(String(appointmentId))) return;
  const db = await createSupabaseServer();
  const token = await accessToken(db);
  if (!token) return;
  const { status, data } = await callFunction("release-appointment-hold", token, { appointmentId });
  if (status !== 200) console.error("[booking] release-appointment-hold", status, data);
}

/** Pagar en el sitio: sin Stripe. La RPC vuelve a mirar todo (opt-in del proveedor, horario y precio). */
export async function bookInPerson(input: BookingInput): Promise<InPersonResult> {
  const { m } = await getI18n();
  const valid = validate(input, m.booking);
  if ("ok" in valid) return valid;
  const user = await getSessionUser();
  if (!user) return { ok: false, error: m.booking.failed, signedOut: true };
  const db = await createSupabaseServer();

  const { data, error } = await db.rpc("book_appointment_in_person", {
    p_service_id: valid.serviceId,
    p_slot_start: valid.slotStart,
    p_slot_end: valid.slotEnd,
    p_name: valid.name,
    p_email: valid.email,
    p_phone: valid.phone || null,
    p_notes: valid.notes || null,
    p_reminder_minutes: valid.reminder,
  });
  if (error || !data) {
    console.error("[booking] book_appointment_in_person", error?.code, error?.message);
    if (error?.code === "23P01") return { ok: false, error: m.booking.slotTaken, slotTaken: true };
    if (error?.code === "28000") return { ok: false, error: m.booking.failed, signedOut: true };
    if (error?.message === "NOTES_REQUIRED") return { ok: false, error: m.booking.requestRequired, needsNotes: true };
    return { ok: false, error: m.booking.failed };
  }
  const appointmentId = String(data);

  // La reserva en el sitio ya es final, así que los avisos salen ahora (la
  // pagada con tarjeta los manda el webhook cuando el cobro se confirma). El
  // correo se espera, con tope, para no prometer uno que no salió.
  const token = await accessToken(db);
  let emailFailed = true;
  if (token) {
    emailFailed = await Promise.race([
      callFunction("send-appointment-email", token, { appointmentId })
        .then(({ status, data: r }) => status >= 300 || Number(r?.attempted ?? 0) > Number(r?.sent ?? 0))
        .catch(() => true),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 6000)),
    ]);
    after(() =>
      callFunction("notify-provider-appointment", token, { appointmentId }).then(({ status, data: r }) => {
        if (status >= 300) console.error("[booking] notify-provider-appointment", status, r);
      }),
    );
  }
  return { ok: true, appointmentId, emailFailed };
}
