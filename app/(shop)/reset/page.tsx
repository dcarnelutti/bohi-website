import type { Metadata } from "next";
import Link from "next/link";
import { MonoIcon } from "@/components/SchemeIcon";
import { getI18n } from "@/lib/i18n";
import { AuthShell } from "@/components/account/AuthShell";
import { ResetForm } from "@/components/account/AuthForms";
import s from "@/components/account/account.module.css";

type Search = Promise<{ error?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.auth.resetTitle} | BohiApp`, robots: { index: false } };
}

export default async function ResetPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const { m, locale } = await getI18n();
  return (
    <AuthShell art="lock" title={m.auth.resetTitle} subtitle={m.auth.resetSubtitle}>
      {sp.error === "link" && (
        <p role="alert" className={s.error} style={{ marginTop: 20 }}>
          <MonoIcon name="alert" size={18} />
          {m.auth.linkInvalid}
        </p>
      )}
      <ResetForm locale={locale} />
      <p className={s.switch}>
        <Link href="/login" className={s.link}>
          {m.auth.backToSignIn}
        </Link>
      </p>
    </AuthShell>
  );
}
