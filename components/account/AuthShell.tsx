import s from "./account.module.css";

/** La tarjeta centrada de las pantallas de acceso. */
export function AuthShell({
  art,
  title,
  subtitle,
  children,
}: {
  art: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={s.authWrap}>
      <div className={s.authCard}>
        <div className={s.authHead}>
          <img src={`/illustrations/${art}.svg`} alt="" />
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
