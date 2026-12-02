import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n";
import { loginHref, safeNext } from "@/lib/paths";
import { getProfile, getSessionUser } from "@/lib/supabase-server";
import { AuthShell } from "@/components/account/AuthShell";
import { WelcomeForm } from "@/components/account/AuthForms";

type Search = Promise<{ next?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.welcome.title} | BohiApp`, robots: { index: false } };
}

// Declaración, no fecha de nacimiento: Apple rechazó pedir ese dato (5.1.1(v),
// 2026-11-07). Hacer pedidos es firmar un contrato, así que se pide la mayoría
// de edad de la provincia, igual que el paso 4 del onboarding de la app.
export default async function WelcomePage({ searchParams }: { searchParams: Search }) {
  const next = safeNext((await searchParams).next);
  const user = await getSessionUser();
  if (!user) redirect(loginHref(next));
  const profile = await getProfile();
  if (profile?.age_confirmed_at) redirect(next);
  const { m, locale } = await getI18n();

  return (
    <AuthShell art="check-badge" title={m.welcome.title} subtitle={m.welcome.subtitle}>
      <WelcomeForm locale={locale} next={next} name={profile?.display_name ?? ""} />
    </AuthShell>
  );
}
