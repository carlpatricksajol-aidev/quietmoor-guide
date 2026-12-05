// The only place that talks to a model. Plain fetch to OpenRouter, JSON schema output,
// token and cost numbers taken from the response (never estimated here).
import type { Usage } from "@/lib/types";

const URL = "https://openrouter.ai/api/v1/chat/completions";

export const WRITER_MODEL = () => process.env.WRITER_MODEL || "anthropic/claude-sonnet-5.5";
export const CHECKER_MODEL = () => process.env.CHECKER_MODEL || "anthropic/claude-haiku-5.5";

export function hasModelKey(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export function emptyUsage(): Usage {
  return { calls: 0, promptTokens: 0, completionTokens: 0, costUsd: null };
}

export type JsonCall = {
  model: string;
  system: string;
  user: string;
  schemaName: string;
  schema: Record<string, unknown>;
  maxTokens: number;
  usage: Usage; // added to in place
};

function parseJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  return JSON.parse(trimmed);
}

export async function callJson<T>(call: JsonCall): Promise<T> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const res = await fetch(URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: call.model,
      max_tokens: call.maxTokens,
      messages: [
        { role: "system", content: call.system },
        { role: "user", content: call.user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: call.schemaName, strict: true, schema: call.schema },
      },
      // These models think before they answer, and that thinking counts against max_tokens
      // and the bill. Both jobs here are short and tightly specified, so the effort is kept
      // low. (It cannot be switched off for the writer model: the provider refuses.)
      reasoning: { effort: "low" },
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`model call failed (${res.status}): ${body}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string }; finish_reason?: string }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  };

  call.usage.calls += 1;
  call.usage.promptTokens += data.usage?.prompt_tokens ?? 0;
  call.usage.completionTokens += data.usage?.completion_tokens ?? 0;
  if (typeof data.usage?.cost === "number") {
    call.usage.costUsd = (call.usage.costUsd ?? 0) + data.usage.cost;
  }

  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  const where = `${call.schemaName}, ${data.usage?.completion_tokens ?? "?"} of ${call.maxTokens} tokens`;
  if (!content) throw new Error(`model returned no content (${where})`);
  if (choice?.finish_reason === "length") throw new Error(`model answer was cut off (${where})`);
  return parseJson(content) as T;
}
