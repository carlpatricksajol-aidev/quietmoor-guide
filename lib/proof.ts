// The shape of proof/results.json, written by scripts/proof.ts and read by the /proof page.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SafetyFlag } from "@/lib/types";

export type ProofResults = {
  generatedAt: string;
  writer: "model" | "stand-in";
  writerModel: string | null;
  checkerModel: string | null;
  customers: number;
  pairs: number;
  identicalPairs: number;
  overlap: { mean: number; median: number; max: number; maxPair: [string, string] | string[] };
  seconds: { mean: number; max: number };
  costUsd: { mean: number; total: number } | null;
  tokens: { meanIn: number; meanOut: number; meanCalls: number } | null;
  checks: {
    lines: number;
    rejectedByRules: number;
    rewritten: number;
    droppedGeneric: number;
    backfilled: number;
  };
  guides: {
    name: string;
    goal: string;
    wake: string;
    bed: string;
    flags: SafetyFlag[];
    lines: number;
    seconds: number;
    costUsd: number | null;
    nearest: { name: string; share: number };
    intro: string;
    safetyLines: string[];
    day1: { time: string; what: string; how: string; because: string }[];
  }[];
};

// Only a run written by the model counts as proof. A stand-in run is never shown.
export async function readProof(): Promise<ProofResults | null> {
  try {
    const raw = await readFile(path.join(process.cwd(), "proof", "results.json"), "utf8");
    const data = JSON.parse(raw) as ProofResults;
    return data.writer === "model" ? data : null;
  } catch {
    return null;
  }
}
