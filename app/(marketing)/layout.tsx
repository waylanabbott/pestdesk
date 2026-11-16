import { MarketingShell } from "./marketing-motion";
import shared from "./marketing.module.css";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MarketingShell>
      <header className={shared.header}>
        <div className={`${shared.wrap} ${shared.headerRow}`}>
          <a href="/" className={shared.logo}>
            PestDesk
          </a>
          <nav className={shared.nav}>
            <a href="/pricing" className={shared.navLink}>
              Pricing
            </a>
            <a href="/login" className={shared.navLink}>
              Sign in
            </a>
            <a
              href="/signup"
              className={`${shared.btn} ${shared.btnHivis} ${shared.navCta}`}
            >
              Get Started
            </a>
          </nav>
        </div>
        <span className={shared.progress} aria-hidden="true" />
      </header>
      <main>{children}</main>
    </MarketingShell>
  );
}
