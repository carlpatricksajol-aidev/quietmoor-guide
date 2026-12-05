import Link from "next/link";
import { BRAND } from "@/lib/brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer__row">
        <p>{BRAND.footer}</p>
        <nav aria-label="Footer">
          <Link href="/how">How it is built</Link>
          <Link href="/proof">Proof</Link>
          <Link href="/quiz">Take the quiz</Link>
        </nav>
      </div>
    </footer>
  );
}
