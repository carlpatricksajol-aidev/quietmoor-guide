import type { Metadata } from "next";
import { QuizForm } from "@/components/QuizForm";

export const metadata: Metadata = { title: "The quiz" };

export default function QuizPage() {
  return <QuizForm />;
}
