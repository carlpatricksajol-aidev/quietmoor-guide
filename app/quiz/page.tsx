import type { Metadata } from "next";
import Image from "next/image";
import { QuizForm } from "@/components/QuizForm";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "The quiz" };

export default function QuizPage() {
  return (
    <div className="quiz">
      <div className="wrap quiz__grid">
        <div className="quiz__main enter">
          <QuizForm />
        </div>
        <figure className="quiz__side">
          <Image
            src="/brand/ritual.webp"
            alt={`Two hands holding a warm cup, a tin of ${BRAND.name} ${BRAND.product} on the bedside table behind`}
            width={1200}
            height={1500}
            sizes="(min-width: 960px) 420px, 1px"
          />
        </figure>
      </div>
    </div>
  );
}
