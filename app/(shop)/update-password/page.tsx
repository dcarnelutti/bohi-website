import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/lib/i18n";
import { getSessionUser } from "@/lib/supabase-server";
import { AuthShell } from "@/components/account/AuthShell";
import { UpdatePasswordForm } from "@/components/account/AuthForms";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/account/account.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.auth.newPasswordTitle} | BohiApp`, robots: { index: false } };
}

// Se llega con la sesión que abre el enlace del correo, o desde la cuenta.
export default async function UpdatePasswordPage() {
  const { m, locale } = await getI18n();
  const user = await getSessionUser();
  return (
    <AuthShell art="lock" title={m.auth.newPasswordTitle} subtitle={m.auth.newPasswordSubtitle}>
      {user ? (
        <UpdatePasswordForm locale={locale} />
      ) : (
        <div className={s.form}>
          <p className={s.finePrint} style={{ fontSize: 14, textAlign: "center" }}>
            {m.auth.needSession}
          </p>
          <Link href="/reset" className={`${shop.btnPrimary} ${shop.btnBlock}`}>
            {m.auth.requestNewLink}
          </Link>
          <Link href="/login?next=%2Fupdate-password" className={`${shop.btnGhost} ${shop.btnBlock}`}>
            {m.auth.signIn}
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
