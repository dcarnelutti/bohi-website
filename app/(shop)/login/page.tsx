import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MonoIcon } from "@/components/SchemeIcon";
import { getI18n } from "@/lib/i18n";
import { loginHref, safeNext } from "@/lib/paths";
import { getSessionUser } from "@/lib/supabase-server";
import { AuthShell } from "@/components/account/AuthShell";
import { LoginForm } from "@/components/account/AuthForms";
import s from "@/components/account/account.module.css";

type Search = Promise<{ next?: string; error?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.auth.signInTitle} | BohiApp`, robots: { index: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getSessionUser()) redirect(next === "/" ? "/account" : next);
  const { m, locale } = await getI18n();

  return (
    <AuthShell art="profile-card" title={m.auth.signInTitle} subtitle={m.auth.signInSubtitle}>
      {sp.error === "link" && (
        <p role="alert" className={s.error} style={{ marginTop: 20 }}>
          <MonoIcon name="alert" size={18} />
          {m.auth.linkInvalid}
        </p>
      )}
      <LoginForm locale={locale} next={next} />
      <p className={s.switch}>
        {m.auth.noAccount}{" "}
        <Link href={loginHref(next, "/signup")} className={s.link}>
          {m.auth.signUp}
        </Link>
      </p>
      <p className={s.finePrint} style={{ marginTop: 14, textAlign: "center" }}>
        {m.auth.appleNote}
      </p>
    </AuthShell>
  );
}
