import Link from "next/link";
import { BRAND } from "@/lib/brand";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="wrap site-header__row">
        <Link href="/" className="wordmark">
          <span className="lampdot" aria-hidden="true" />
          {BRAND.name}
        </Link>
        <nav className="site-nav" aria-label="Main">
          <Link href="/how">How it is built</Link>
          <Link href="/proof">Proof</Link>
          <Link href="/quiz" className="btn btn--small">
            Take the quiz
          </Link>
        </nav>
      </div>
    </header>
  );
}
