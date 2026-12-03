import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n";
import { loginHref, safeNext } from "@/lib/paths";
import { getSessionUser } from "@/lib/supabase-server";
import { AuthShell } from "@/components/account/AuthShell";
import { SignupForm } from "@/components/account/AuthForms";
import s from "@/components/account/account.module.css";

type Search = Promise<{ next?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.auth.signUpTitle} | BohiApp`, robots: { index: false } };
}

export default async function SignupPage({ searchParams }: { searchParams: Search }) {
  const next = safeNext((await searchParams).next);
  if (await getSessionUser()) redirect(next === "/" ? "/account" : next);
  const { m, locale } = await getI18n();

  return (
    <AuthShell art="party-popper" title={m.auth.signUpTitle} subtitle={m.auth.signUpSubtitle}>
      <SignupForm locale={locale} next={next} />
      <p className={s.switch}>
        {m.auth.haveAccount}{" "}
        <Link href={loginHref(next)} className={s.link}>
          {m.auth.signIn}
        </Link>
      </p>
    </AuthShell>
  );
}
