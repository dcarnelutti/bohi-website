import "server-only";
import { cache } from "react";
import { supabase } from "./supabase";
import { createSupabaseServer, getSessionUser } from "./supabase-server";
import { isUuid, SHOW_INACTIVE } from "./catalog";
import { dayOf } from "./booking-dates";

export type BookableService = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  /** false = no ocupa la agenda: se compra sin elegir horario (migración 111). */
  requires_slot: boolean;
};

export type BookingProvider = {
  id: string;
  name: string;
  booking_enabled: boolean;
  timezone: string;
  max_advance_days: number;
  cancellation_fee: number | null;
  no_show_fee: number | null;
  currency: string;
  /** Solo los servicios con precio: igual que la app, una cita gratis no se reserva en línea. */
  services: BookableService[];
};

/**
 * Lo que hace falta para mostrar el calendario. Lee con la clave anónima, que
 * ya tiene permiso sobre estas columnas: los horarios se miran sin cuenta.
 */
export const getBookingProvider = cache(async (id: string): Promise<BookingProvider | null> => {
  if (!isUuid(id)) return null;
  const [prov, svcs] = await Promise.all([
    supabase
      .from("service_providers")
      .select("id, company, full_name, booking_enabled, timezone, max_advance_days, cancellation_fee, no_show_fee, booking_currency, is_active")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("provider_services")
      .select("id, name, description, price, duration_minutes, requires_slot")
      .eq("provider_id", id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);
  if (prov.error) console.error("[booking] provider", prov.error.message);
  if (svcs.error) console.error("[booking] services", svcs.error.message);
  const p = prov.data;
  if (!p || (!p.is_active && !SHOW_INACTIVE)) return null;
  return {
    id: p.id,
    name: p.company || p.full_name,
    booking_enabled: !!p.booking_enabled,
    timezone: p.timezone || "America/Edmonton",
    max_advance_days: Math.min(Math.max(p.max_advance_days ?? 30, 1), 90),
    cancellation_fee: p.cancellation_fee === null ? null : Number(p.cancellation_fee),
    no_show_fee: p.no_show_fee === null ? null : Number(p.no_show_fee),
    currency: p.booking_currency || "CAD",
    services: ((svcs.data ?? []) as BookableService[])
      .map((s) => ({ ...s, price: Number(s.price ?? 0), requires_slot: s.requires_slot !== false }))
      .filter((s) => s.price > 0),
  };
});

export type PaymentOptions = { card: boolean; inPerson: boolean };

/**
 * Cómo se puede pagar la cita. `accepts_in_person_payment` solo lo ve una
 * sesión (la columna no está concedida a anon) y `provider_accepts_card` dice
 * si el proveedor tiene Stripe conectado sin exponer su cuenta.
 */
export async function getPaymentOptions(providerId: string): Promise<PaymentOptions> {
  const db = await createSupabaseServer();
  const [prov, card] = await Promise.all([
    db.from("service_providers").select("accepts_in_person_payment").eq("id", providerId).maybeSingle(),
    db.rpc("provider_accepts_card", { p_provider_id: providerId }),
  ]);
  return { card: card.data === true, inPerson: prov.data?.accepts_in_person_payment === true };
}

export type Slot = { start: string; end: string };

/** El horario sigue libre: la misma función que usa la app y que vuelve a mirar el servidor al cobrar. */
export async function findSlot(provider: BookingProvider, serviceId: string, start: string): Promise<Slot | null> {
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_provider_id: provider.id,
    p_service_id: serviceId,
    p_date: dayOf(start, provider.timezone),
  });
  if (error) {
    console.error("[booking] slots", error.message);
    return null;
  }
  const wanted = Date.parse(start);
  const hit = ((data ?? []) as { slot_start: string; slot_end: string }[]).find((s) => Date.parse(s.slot_start) === wanted);
  return hit ? { start: hit.slot_start, end: hit.slot_end } : null;
}

export type ContactDefaults = { name: string; email: string; phone: string; hasPush: boolean };

export async function getContactDefaults(): Promise<ContactDefaults | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const db = await createSupabaseServer();
  const { data } = await db.from("users").select("display_name, email, phone, push_token").eq("id", user.id).maybeSingle();
  return {
    name: data?.display_name ?? "",
    email: data?.email ?? user.email ?? "",
    phone: data?.phone ?? "",
    // El recordatorio es un push a la app: sin token no llegaría nunca, así que
    // ni se ofrece (en la app pasa lo mismo).
    hasPush: !!data?.push_token,
  };
}

export type Appointment = {
  id: string;
  provider_id: string;
  service_id: string | null;
  status: string;
  payment_method: string | null;
  /** null en un servicio sin horario. */
  starts_at: string | null;
  price: number;
  currency: string;
  service_name: string | null;
  customer_email: string | null;
};

/** La cita de quien navega (la RLS no deja ver las ajenas). */
export async function getMyAppointment(id: string): Promise<Appointment | null> {
  if (!isUuid(id)) return null;
  const db = await createSupabaseServer();
  const { data } = await db
    .from("provider_appointments")
    .select("id, provider_id, service_id, status, payment_method, starts_at, price, currency, service_name, customer_email")
    .eq("id", id)
    .maybeSingle();
  return data ? { ...(data as Appointment), price: Number(data.price ?? 0) } : null;
}

/** El access token de quien navega, para llamar una función después de responder (`after`). */
export async function sessionAccessToken(): Promise<string | null> {
  const db = await createSupabaseServer();
  const { data } = await db.auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * Pide soltar los horarios retenidos por pagos con tarjeta abandonados de este
 * proveedor (lo mismo que hace la app al abrir el calendario). Si falla no pasa
 * nada: el barrido de 30 minutos los libera igual.
 */
export async function releaseProviderHolds(providerId: string, token: string): Promise<void> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/release-appointment-hold`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ providerId }),
    cache: "no-store",
  }).catch(() => null);
  if (res && !res.ok) console.error("[booking] release-appointment-hold", res.status);
}
