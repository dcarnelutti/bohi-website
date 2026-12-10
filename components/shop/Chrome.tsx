import Image from "next/image";
import Link from "next/link";
import { MonoIcon } from "@/components/SchemeIcon";
import type { I18n } from "@/lib/i18n";
import { SHOW_INACTIVE } from "@/lib/catalog";
import { APP_STORE_URL, ORGANIZER_MAILTO, PROVIDERS_URL, VENDORS_URL } from "@/lib/site";
import type { SessionUser } from "@/lib/supabase-server";
import { HeaderCart } from "@/components/cart/HeaderCart";
import { LocaleSwitch } from "./LocaleSwitch";
import account from "@/components/account/account.module.css";
import styles from "./shop.module.css";
import { StickerIcon } from "@/components/SchemeIcon";
import { STICKER_TILE } from "@/lib/schemeIcons";

function SearchForm({ i18n, defaultValue }: { i18n: I18n; defaultValue?: string }) {
  const { m } = i18n;
  return (
    <form action="/search" role="search" className={styles.searchForm}>
      <MonoIcon name="search" size={18} className={styles.searchIcon} />
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={m.nav.searchPlaceholder}
        aria-label={m.nav.searchLabel}
        autoComplete="off"
      />
      <button type="submit" className={styles.searchButton}>
        {m.nav.searchLabel}
      </button>
    </form>
  );
}

function AccountLink({ i18n, user }: { i18n: I18n; user: SessionUser | null }) {
  const { m } = i18n;
  if (!user) {
    return (
      <Link href="/login" className={account.signInLink} aria-label={m.nav.signIn}>
        <MonoIcon name="user" size={18} />
        <span className={account.signInText}>{m.nav.signIn}</span>
      </Link>
    );
  }
  const initial = (user.email ?? "?").trim().charAt(0).toUpperCase();
  return (
    <Link href="/account" className={account.iconLink} aria-label={m.nav.account} title={m.nav.account}>
      <span className={account.accountInitial} aria-hidden>
        {initial}
      </span>
    </Link>
  );
}

export function SiteHeader({ i18n, query, user }: { i18n: I18n; query?: string; user: SessionUser | null }) {
  const { m, locale } = i18n;
  return (
    <>
      {SHOW_INACTIVE && <div className={styles.previewBanner}>{m.preview.banner}</div>}
      <header className={styles.header}>
        <div className={styles.container}>
          <div className={styles.headerRow}>
            <Link href="/" className={styles.brand}>
              <Image src="/bohiapp.png" alt="" width={32} height={32} className={styles.brandLogo} />
              <span>BohiApp</span>
            </Link>
            <SearchForm i18n={i18n} defaultValue={query} />
            <div className={styles.headerActions}>
              <a href="/#negocios" className={styles.headerLink}>
                {m.nav.forBusiness}
              </a>
              <LocaleSwitch locale={locale} label={m.nav.language} signedIn={!!user} />
              <a
                href={APP_STORE_URL}
                className={`${styles.btnPrimary} ${styles.btnSmall} ${styles.getAppButton}`}
                aria-label={m.nav.getApp}
              >
                <MonoIcon name="smartphone" light="alpha" size={16} />
                <span className={styles.getAppText}>{m.nav.getApp}</span>
              </a>
              <HeaderCart locale={locale} />
              <AccountLink i18n={i18n} user={user} />
            </div>
          </div>
          <div className={styles.mobileSearch}>
            <SearchForm i18n={i18n} defaultValue={query} />
          </div>
        </div>
      </header>
    </>
  );
}

export function AppBand({ i18n }: { i18n: I18n }) {
  const { m } = i18n;
  return (
    <section className={styles.appBand}>
      <div className={styles.appBandText}>
        <h2>{m.appBand.title}</h2>
        <p>{m.appBand.body}</p>
      </div>
      <a href={APP_STORE_URL} className={styles.appStoreBtn}>
        <MonoIcon name="smartphone" size={18} />
        {m.appBand.appStore}
      </a>
    </section>
  );
}

export function BusinessBand({ i18n }: { i18n: I18n }) {
  const { m } = i18n;
  const links = [
    { href: VENDORS_URL, label: m.business.store, art: "store" as const },
    { href: PROVIDERS_URL, label: m.business.provider, art: "briefcase" as const },
    { href: ORGANIZER_MAILTO, label: m.business.organizer, art: "ticket" as const },
  ];
  return (
    <section className={styles.businessBand} id="negocios">
      <h2>{m.business.title}</h2>
      <p>{m.business.body}</p>
      <div className={styles.businessLinks}>
        {links.map((l) => (
          <a key={l.art} href={l.href} className={styles.businessLink}>
            <span className={styles.stickerTile} style={{ background: STICKER_TILE[l.art], width: 44, height: 44, borderRadius: 12 }}>
              <StickerIcon name={l.art} size={31} />
            </span>
            {l.label}
          </a>
        ))}
      </div>
    </section>
  );
}

export function SiteFooter({ i18n }: { i18n: I18n }) {
  const { m } = i18n;
  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.footerRow}>
          <Link href="/" className={styles.brand}>
            <Image src="/bohiapp.png" alt="" width={28} height={28} className={styles.brandLogo} />
            <span>BohiApp</span>
          </Link>
          {/* Apple pide que privacidad y soporte se alcancen desde la home:
              el revisor entra por aquí. */}
          <nav className={styles.footerNav}>
            <Link href="/about">{m.footer.about}</Link>
            <Link href="/faq">{m.footer.faq}</Link>
            <Link href="/support">{m.footer.support}</Link>
            <Link href="/privacy">{m.footer.privacy}</Link>
            <Link href="/terms">{m.footer.terms}</Link>
            <a href={VENDORS_URL}>{m.footer.vendors}</a>
            <a href={PROVIDERS_URL}>{m.footer.providers}</a>
          </nav>
        </div>
        <p className={styles.footerNote}>
          © {new Date().getFullYear()} BohiApp. {m.footer.tagline}
        </p>
      </div>
    </footer>
  );
}
