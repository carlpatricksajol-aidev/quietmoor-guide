import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { PLANS } from "@/lib/plans";
import { PRODUCTS } from "@/lib/products";

// The foot of every page except the quiz: the wordmark large, four short columns of links,
// then the two lines that say plainly what this site is.
const COLUMNS: { title: string; links: { href: string; text: string }[] }[] = [
  {
    title: "The quiz",
    links: [
      { href: "/quiz", text: "Take the quiz" },
      { href: "/#how", text: "How it works" },
      { href: "/#get", text: "What you get" },
    ],
  },
  {
    title: "The range",
    links: PRODUCTS.map((p) => ({ href: `/#range-${p.id}`, text: p.name })),
  },
  {
    title: "Plans",
    links: PLANS.map((p) => ({ href: "/#plans", text: p.name })),
  },
  {
    title: "Help",
    links: [
      { href: "/#faq", text: "Questions" },
      { href: "/how", text: "How it is built" },
      { href: "/proof", text: "Proof" },
      { href: "/ceo", text: "CEO dashboard" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer on-ink no-print">
      <div className="wrap site-footer__grid">
        <div className="site-footer__brand">
          <p className="site-footer__mark" aria-hidden="true">
            {BRAND.name}
          </p>
          <p className="site-footer__line">A quiz that plans your evenings.</p>
        </div>
        <nav aria-label="Footer" className="site-footer__nav">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="label">{col.title}</p>
              <ul>
                {col.links.map((l) => (
                  <li key={l.text}>
                    <Link href={l.href}>{l.text}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="site-footer__note">
          <p>
            {BRAND.name} is a wellness routine, not a medical treatment. It is not intended to diagnose, treat or cure any
            condition, including sleep disorders.
          </p>
          <p>{BRAND.footer}</p>
          <p>
            {BRAND.name}, its products and their prices are made up. The photographs were made with an image model, and the
            people in them are not customers.
          </p>
        </div>
      </div>
    </footer>
  );
}
