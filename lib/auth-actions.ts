"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { getI18n } from "./i18n";
import type { Messages } from "./messages";
import { isPasswordPwned } from "./password";
import { isValidEmail, safeNext } from "./paths";
import { supabase as anonClient } from "./supabase";
import { afterAuthPath, requestOrigin } from "./auth-server";
import { createSupabaseServer, getSessionUser } from "./supabase-server";

// Lo que devuelve cada formulario. Se reenvían los campos escritos porque React
// vacía el formulario después de cada envío y perderlos tras un error molesta.
export type FormState = {
  error?: string;
  email?: string;
  name?: string;
  sentTo?: string;
  saved?: boolean;
};

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

function authError(error: { code?: string; status?: number }, m: Messages): string {
  switch (error.code) {
    case "invalid_credentials":
      return m.auth.badCredentials;
    case "email_not_confirmed":
      return m.auth.notConfirmed;
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return m.auth.rateLimited;
    case "email_address_invalid":
    case "validation_failed":
      return m.auth.invalidEmail;
    case "weak_password":
      return m.auth.weakPassword;
    case "same_password":
      return m.auth.samePassword;
  }
  return error.status === 429 ? m.auth.rateLimited : m.auth.generic;
}


export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getI18n();
  const email = text(formData.get("email")).trim();
  const password = text(formData.get("password"));
  const next = safeNext(formData.get("next"));
  if (!isValidEmail(email)) return { error: m.auth.invalidEmail, email };
  if (!password) return { error: m.auth.badCredentials, email };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: authError(error ?? {}, m), email };
  redirect(await afterAuthPath(supabase, data.user.id, next));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getI18n();
  const email = text(formData.get("email")).trim();
  const password = text(formData.get("password"));
  const next = safeNext(formData.get("next"));

  if (formData.get("agreed") !== "on") return { error: m.auth.agreeToContinue, email };
  if (!isValidEmail(email)) return { error: m.auth.invalidEmail, email };
  if (password.length < 8) return { error: m.auth.weakPassword, email };
  if (await isPasswordPwned(password)) return { error: m.auth.passwordCompromised, email };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await requestOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: authError(error, m), email };

  // El mismo correo de bienvenida que manda la app al registrarse. Va después
  // de responder para no hacer esperar a nadie por un correo.
  after(async () => {
    await anonClient.functions.invoke("send-welcome-email", { body: { email } }).catch(() => {});
  });

  if (data.session && data.user) redirect(await afterAuthPath(supabase, data.user.id, next));
  return { sentTo: email };
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getI18n();
  const email = text(formData.get("email")).trim();
  if (!isValidEmail(email)) return { error: m.auth.invalidEmail, email };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await requestOrigin()}/auth/callback?next=/update-password`,
  });
  // Mismo mensaje exista o no la cuenta: la pantalla no confirma qué correos
  // están registrados. Solo el límite de envíos se dice tal cual.
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { error: m.auth.rateLimited, email };
  return { sentTo: email };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getI18n();
  const user = await getSessionUser();
  if (!user) return { error: m.auth.needSession };
  const password = text(formData.get("password"));
  const confirm = text(formData.get("confirm"));
  if (password.length < 8) return { error: m.auth.weakPassword };
  if (password !== confirm) return { error: m.auth.passwordsDoNotMatch };
  if (await isPasswordPwned(password)) return { error: m.auth.passwordCompromised };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: authError(error, m) };
  redirect("/account?password=updated");
}

/**
 * El último paso del onboarding de la app, en la web: la declaración de
 * mayoría de edad y la aceptación de los Términos. No marca
 * `onboarding_completed`: así la app igual muestra su propio onboarding
 * (países, avisos, ubicación) la primera vez que esta persona la abra.
 */
export async function completeWelcome(_: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getI18n();
  const user = await getSessionUser();
  const next = safeNext(formData.get("next"));
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);

  const name = text(formData.get("name")).trim().slice(0, 80);
  if (formData.get("confirmed") !== "on") return { error: m.welcome.mustConfirm, name };

  const supabase = await createSupabaseServer();
  const update: Record<string, string> = { age_confirmed_at: new Date().toISOString() };
  if (name) update.display_name = name;
  const { error } = await supabase.from("users").update(update).eq("id", user.id);
  if (error) return { error: m.auth.generic, name };
  if (name) await supabase.auth.updateUser({ data: { full_name: name } }).catch(() => {});
  redirect(next);
}

export async function saveName(_: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getI18n();
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/account");
  const name = text(formData.get("name")).trim().slice(0, 80);
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("users").update({ display_name: name || null }).eq("id", user.id);
  if (error) return { error: m.auth.generic, name };
  if (name) await supabase.auth.updateUser({ data: { full_name: name } }).catch(() => {});
  return { saved: true, name };
}

/**
 * Cierra la sesión solo en este navegador (`scope: "local"`). El valor por
 * defecto de Supabase es "global" y revoca todas las sesiones: también sacaría
 * a la persona de la app en su teléfono.
 */
export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}

/** El idioma elegido en la web también es el de los correos y avisos, como en la app. */
export async function saveLocale(locale: string): Promise<void> {
  if (locale !== "es" && locale !== "en") return;
  const user = await getSessionUser();
  if (!user) return;
  const supabase = await createSupabaseServer();
  await supabase.from("users").update({ locale }).eq("id", user.id);
}
