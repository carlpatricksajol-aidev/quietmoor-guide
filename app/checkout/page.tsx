import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { ProductArt } from "@/components/ProductArt";
import { BRAND } from "@/lib/brand";
import {
  checkoutHref,
  firstBoxPrice,
  firstBoxSaving,
  firstBoxSeparately,
  monthlySaving,
  parseOrder,
  PLAN_TERMS,
  PLANS,
} from "@/lib/plans";
import { perMonth, product, usd } from "@/lib/products";
import { isUuid } from "@/lib/store";

// The end of the line for "Start this plan" and "Choose a plan": an order summary, and a
// plain statement that this is a demo. There is no form here on purpose: no email, no
// address, no card, and no pretend confirmation. A real build would hand this order to the
// store's own checkout and subscription system.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  return (
    <Suspense
      fallback={
        <div className="order__loading on-tint" role="status">
          <p className="h-section">Opening your order</p>
        </div>
      }
    >
      <Order searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Order({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const order = parseOrder(new URLSearchParams({ plan: one(sp.plan), add: one(sp.add) }));
  const from = isUuid(one(sp.from)) ? one(sp.from) : null;
  const back = from ? { href: `/guide/${from}`, text: "Back to your plan" } : { href: "/#plans", text: "Back to the plans" };

  if (!order) {
    return (
      <section className="order on-tint">
        <div className="wrap order__wrap">
          <h1 className="h-hero">Pick a plan first</h1>
          <ul className="order__pick">
            {PLANS.map((plan) => (
              <li key={plan.id}>
                <Link href={checkoutHref(plan.id, [], from ?? undefined)} className="textlink">
                  {plan.name}, {perMonth(plan.monthlyPrice)}
                </Link>
              </li>
            ))}
          </ul>
          <Link href={back.href} className="textlink">
            {back.text}
          </Link>
        </div>
      </section>
    );
  }

  const { plan, addOns } = order;
  const saveBox = firstBoxSaving(plan);
  const saveMonth = monthlySaving(plan);

  return (
    <section className="order on-tint">
      <div className="wrap order__wrap">
        <header className="order__head">
          <p className="label">Your order</p>
          <h1 className="h-hero">{plan.name}</h1>
          <p className="order__line">{plan.line}</p>
        </header>

        <div className="notice order__demo" role="note">
          <p>
            <b>This is a demo.</b> {BRAND.name} is a made-up brand, nothing is sold and no payment is taken.
          </p>
          <p>In a real build this step hands the order to the store&rsquo;s checkout and subscription system.</p>
        </div>

        <div className="order__card">
          <h2 className="h-card">What is in it</h2>
          <ul className="order__items">
            {[...plan.monthly, ...plan.firstBox].map((id) => (
              <li key={id}>
                <span className="order__thumb" aria-hidden="true">
                  <ProductArt id={id} decorative sizes="96px" />
                </span>
                <span className="order__name">
                  {product(id).name}
                  <small>
                    {product(id).size}. {plan.monthly.includes(id) ? "Every 30 days" : "In the first box"}
                  </small>
                </span>
                <span className="order__price">In the plan</span>
              </li>
            ))}
            {addOns.map((p) => (
              <li key={p.id}>
                <span className="order__thumb" aria-hidden="true">
                  <ProductArt id={p.id} decorative sizes="96px" />
                </span>
                <span className="order__name">
                  {p.name}
                  <small>{p.size}. Added to the first box</small>
                </span>
                <span className="order__price mono">{usd(p.price)}</span>
              </li>
            ))}
          </ul>

          <dl className="order__sums">
            <div>
              <dt>{plan.name}, first box</dt>
              <dd className="mono">{usd(firstBoxPrice(plan))}</dd>
            </div>
            {addOns.map((p) => (
              <div key={p.id}>
                <dt>{p.name}</dt>
                <dd className="mono">{usd(p.price)}</dd>
              </div>
            ))}
            <div className="order__total">
              <dt>First box</dt>
              <dd className="mono">{usd(order.firstBoxTotal)}</dd>
            </div>
            <div>
              <dt>Then, every 30 days</dt>
              <dd className="mono">{perMonth(order.monthly)}</dd>
            </div>
          </dl>
          {saveBox > 0 ? (
            <p className="order__save">
              First box {usd(firstBoxPrice(plan))} instead of {usd(firstBoxSeparately(plan))}
            </p>
          ) : saveMonth > 0 ? (
            <p className="order__save">Save {usd(saveMonth)} a month</p>
          ) : null}

          <ul className="checks checks--small">
            {PLAN_TERMS.map((t) => (
              <li key={t}>
                <Check size={18} strokeWidth={1.5} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <Link href={back.href} className="textlink">
          {back.text}
        </Link>
      </div>
    </section>
  );
}
