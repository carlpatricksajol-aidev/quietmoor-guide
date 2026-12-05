import { BRAND } from "@/lib/brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p>{BRAND.footer}</p>
      </div>
    </footer>
  );
}
