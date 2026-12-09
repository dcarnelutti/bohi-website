import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Heart, LogOut } from "lucide-react";
import { MonoIcon } from "@/components/SchemeIcon";
import { getI18n } from "@/lib/i18n";
import { signOut } from "@/lib/auth-actions";
import { APP_STORE_URL } from "@/lib/site";
import { createSupabaseServer, getProfile, getSessionUser } from "@/lib/supabase-server";
import { NameForm } from "@/components/account/AuthForms";
import shop from "@/components/shop/shop.module.css";
import s from "@/components/account/account.module.css";

type Search = Promise<{ password?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: `${m.account.title} | BohiApp`, robots: { index: false } };
}

export default async function AccountPage({ searchParams }: { searchParams: Search }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Faccount");
  const [{ m, locale }, profile, sp] = await Promise.all([getI18n(), getProfile(), searchParams]);
  const supabase = await createSupabaseServer();
  const { count: favorites } = await supabase
    .from("wishlists")
    .select("product_id", { count: "exact", head: true })
    .eq("user_id", user.id);

  const name = profile?.display_name?.trim() ?? "";
  const email = profile?.email || user.email || "";
  const initial = (name || email || "?").charAt(0).toUpperCase();

  return (
    <div className={shop.container}>
      <div className={s.accountWrap}>
        <div className={s.accountHead}>
          <span className={s.avatar} aria-hidden>
            {initial}
          </span>
          <div>
            <h1>{name ? m.account.hello(name) : m.account.title}</h1>
            <p>{email}</p>
          </div>
        </div>

        {sp.password === "updated" && (
          <p role="status" className={s.success}>
            {m.account.passwordUpdated}
          </p>
        )}

        <section className={s.panel}>
          <h2>{m.account.details}</h2>
          <NameForm locale={locale} name={name} />
          <div className={s.field} style={{ marginTop: 14 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{m.account.email}</span>
            <span style={{ fontSize: 15, overflowWrap: "anywhere" }}>{email}</span>
          </div>
        </section>

        <nav className={s.menu} aria-label={m.account.title}>
          <Link href="/favorites">
            <Heart size={20} aria-hidden /> {m.account.favorites}
            {!!favorites && <span className={s.menuCount}>{favorites}</span>}
            <ChevronRight size={18} aria-hidden />
          </Link>
          <Link href="/cart">
            <MonoIcon name="cart" size={20} /> {m.account.cart}
            <ChevronRight size={18} aria-hidden />
          </Link>
          <Link href="/update-password">
            <MonoIcon name="lock" size={20} /> {m.account.changePassword}
            <ChevronRight size={18} aria-hidden />
          </Link>
        </nav>

        <section className={s.panel}>
          <h2>{m.account.ordersTitle}</h2>
          <p className={s.summaryNote} style={{ fontSize: 14, lineHeight: "20px" }}>
            {m.account.ordersBody}
          </p>
          <a href={APP_STORE_URL} className={`${shop.btnGhost} ${shop.btnSmall}`} style={{ marginTop: 12 }}>
            <MonoIcon name="smartphone" size={16} /> {m.nav.getApp}
          </a>
        </section>

        <form action={signOut} className={s.signOutRow}>
          <button type="submit" className={shop.btnGhost}>
            <LogOut size={18} aria-hidden /> {m.account.signOut}
          </button>
          <p>{m.account.signOutNote}</p>
        </form>
      </div>
    </div>
  );
}
