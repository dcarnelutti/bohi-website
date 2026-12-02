"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CircleAlert, CircleCheck, MailCheck } from "lucide-react";
import {
  completeWelcome,
  requestPasswordReset,
  saveName,
  signIn,
  signOut,
  signUp,
  updatePassword,
  type FormState,
} from "@/lib/auth-actions";
import type { Locale } from "@/lib/i18n";
import { messages } from "@/lib/messages";
import shop from "@/components/shop/shop.module.css";
import s from "./account.module.css";

const initial: FormState = {};

function ErrorBox({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p role="alert" className={s.error}>
      <CircleAlert size={18} aria-hidden />
      {text}
    </p>
  );
}

function SuccessBox({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className={s.success}>
      <CircleCheck size={18} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

function Submit({ pending, label, busy }: { pending: boolean; label: string; busy: string }) {
  return (
    <button
      type="submit"
      className={`${shop.btnPrimary} ${shop.btnBlock} ${pending ? s.btnBusy : ""}`}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? busy : label}
    </button>
  );
}

// Los Términos y la Política se abren en otra pestaña para no perder lo que
// ya se escribió en el formulario.
function LegalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={s.link}>
      {children}
    </a>
  );
}

export function LoginForm({ locale, next }: { locale: Locale; next: string }) {
  const m = messages[locale].auth;
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <form action={action} className={s.form}>
      <input type="hidden" name="next" value={next} />
      <ErrorBox text={state.error} />
      <div className={s.field}>
        <label htmlFor="email">{m.email}</label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className={s.input} />
      </div>
      <div className={s.field}>
        <label htmlFor="password">{m.password}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={s.input} />
      </div>
      <p className={s.right}>
        <Link href="/reset" className={s.link}>
          {m.forgotPassword}
        </Link>
      </p>
      <Submit pending={pending} label={m.signIn} busy={m.signingIn} />
    </form>
  );
}

export function SignupForm({ locale, next }: { locale: Locale; next: string }) {
  const m = messages[locale].auth;
  const [state, action, pending] = useActionState(signUp, initial);

  if (state.sentTo) {
    return (
      <div className={s.form}>
        <SuccessBox>
          <strong>{m.checkEmailTitle}</strong>
          <br />
          {m.checkEmailBody(state.sentTo)}
        </SuccessBox>
        <p className={s.finePrint}>{m.sameBrowser}</p>
        <Link href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className={`${shop.btnGhost} ${shop.btnBlock}`}>
          <MailCheck size={18} aria-hidden /> {m.backToSignIn}
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className={s.form}>
      <input type="hidden" name="next" value={next} />
      <ErrorBox text={state.error} />
      <div className={s.field}>
        <label htmlFor="email">{m.email}</label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className={s.input} />
      </div>
      <div className={s.field}>
        <label htmlFor="password">{m.password}</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          aria-describedby="password-hint"
          className={s.input}
        />
        <span id="password-hint" className={s.hint}>
          {m.passwordHint}
        </span>
      </div>
      <label className={s.check}>
        <input type="checkbox" name="agreed" required />
        <span>
          {m.agreePrefix} <LegalLink href="/terms">{m.termsLink}</LegalLink> {m.agreeAnd}{" "}
          <LegalLink href="/privacy">{m.privacyLink}</LegalLink>
          {m.agreeSuffix}
        </span>
      </label>
      {/* La PIPA de Alberta (s.13.1) pide avisar de los proveedores fuera de
          Canadá antes o al momento de pedir los datos; un enlace suelto a la
          política no alcanza. Mismo texto que la app. */}
      <p className={s.finePrint}>
        {m.foreignNoteBefore} <LegalLink href="/privacy#section-4">{m.foreignNoteLink}</LegalLink> {m.foreignNoteAfter}
      </p>
      <Submit pending={pending} label={m.createAccount} busy={m.creatingAccount} />
    </form>
  );
}

export function ResetForm({ locale }: { locale: Locale }) {
  const m = messages[locale].auth;
  const [state, action, pending] = useActionState(requestPasswordReset, initial);

  if (state.sentTo) {
    return (
      <div className={s.form}>
        <SuccessBox>{m.resetSent}</SuccessBox>
        <p className={s.finePrint}>{m.sameBrowser}</p>
        <Link href="/login" className={`${shop.btnGhost} ${shop.btnBlock}`}>
          {m.backToSignIn}
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className={s.form}>
      <ErrorBox text={state.error} />
      <div className={s.field}>
        <label htmlFor="email">{m.email}</label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className={s.input} />
      </div>
      <Submit pending={pending} label={m.sendLink} busy={m.sending} />
    </form>
  );
}

export function UpdatePasswordForm({ locale }: { locale: Locale }) {
  const m = messages[locale].auth;
  const [state, action, pending] = useActionState(updatePassword, initial);
  return (
    <form action={action} className={s.form}>
      <ErrorBox text={state.error} />
      <div className={s.field}>
        <label htmlFor="password">{m.newPassword}</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={s.input} />
        <span className={s.hint}>{m.passwordHint}</span>
      </div>
      <div className={s.field}>
        <label htmlFor="confirm">{m.confirmNewPassword}</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className={s.input} />
      </div>
      <Submit pending={pending} label={m.savePassword} busy={m.saving} />
    </form>
  );
}

export function WelcomeForm({ locale, next, name }: { locale: Locale; next: string; name: string }) {
  const m = messages[locale].welcome;
  const [state, action, pending] = useActionState(completeWelcome, initial);
  return (
    <>
      <form action={action} className={s.form}>
        <input type="hidden" name="next" value={next} />
        <ErrorBox text={state.error} />
        <div className={s.field}>
          <label htmlFor="name">{m.nameLabel}</label>
          <input id="name" name="name" type="text" autoComplete="name" maxLength={80} defaultValue={state.name ?? name} className={s.input} />
        </div>
        <label className={s.check}>
          <input type="checkbox" name="confirmed" required />
          <span>
            {m.ageConfirmPrefix} <LegalLink href="/terms">{m.ageConfirmTerms}</LegalLink> {m.ageConfirmAnd}{" "}
            <LegalLink href="/privacy">{m.ageConfirmPrivacy}</LegalLink>.
          </span>
        </label>
        <Submit pending={pending} label={m.finish} busy={messages[locale].auth.saving} />
      </form>
      {/* Sin la declaración no hay cuenta que usar, pero tampoco es un callejón:
          se puede seguir mirando como invitado, igual que en la app. */}
      <form action={signOut} className={s.switch}>
        <button type="submit" className={s.textButton}>
          {m.notNow}
        </button>
      </form>
    </>
  );
}

export function NameForm({ locale, name }: { locale: Locale; name: string }) {
  const m = messages[locale].account;
  const [state, action, pending] = useActionState(saveName, initial);
  return (
    <form action={action}>
      <ErrorBox text={state.error} />
      <div className={s.inline}>
        <div className={s.field}>
          <label htmlFor="name">{m.name}</label>
          <input id="name" name="name" type="text" autoComplete="name" maxLength={80} defaultValue={state.name ?? name} className={s.input} />
        </div>
        <button type="submit" className={`${shop.btnGhost} ${pending ? s.btnBusy : ""}`} disabled={pending}>
          {state.saved && !pending ? (
            <>
              <CircleCheck size={16} aria-hidden /> {m.saved}
            </>
          ) : (
            m.save
          )}
        </button>
      </div>
    </form>
  );
}
