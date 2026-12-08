// "Take the quiz": the one label for the one action. Three coats for three grounds; the
// arrow steps forward when you point at it (see .btn in base.css). No script.
import Link from "next/link";

export function Arrow() {
  return (
    <svg className="btn__arrow" viewBox="0 0 20 12" width="20" height="12" aria-hidden="true">
      <path d="M0 6h17M12.5 1.5 17.5 6l-5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function QuizCta({
  href = "/quiz",
  coat = "lime",
}: {
  href?: string;
  coat?: "lime" | "ink" | "white";
}) {
  return (
    <Link href={href} className={`btn btn--${coat}`}>
      Take the quiz
      <Arrow />
    </Link>
  );
}
