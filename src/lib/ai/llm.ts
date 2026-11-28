import "server-only";

/** Provider-independent interface. MVP ships Anthropic; add OpenAI etc. by implementing `LlmProvider`. */
export type Msg = { role: "user" | "assistant"; content: string | unknown[] };
export type ToolDef = { name: string; description: string; input_schema: Record<string, unknown> };
export type LlmResult = { text: string; toolUses: { id: string; name: string; input: Record<string, unknown> }[]; raw: unknown[]; inputTokens: number; outputTokens: number };
export interface LlmProvider { name: string; model: string; complete(a: { system: string; messages: Msg[]; tools: ToolDef[] }): Promise<LlmResult> }

export function getProvider(): LlmProvider | null {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
  return {
    name: "anthropic", model,
    async complete({ system, messages, tools }) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: 1200, system, messages, ...(tools.length ? { tools } : {}) }), signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) throw new Error(`LLM error ${res.status}`);
      const j = await res.json();
      const blocks: any[] = j.content ?? [];
      return { text: blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim(), toolUses: blocks.filter((b) => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, input: b.input ?? {} })), raw: blocks, inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0 };
    },
  };
}
// Cost in micro-USD from per-million-token prices you set in env (left at 0 until configured).
export const costMicroUsd = (i: number, o: number) => Math.round(i * Number(process.env.AI_PRICE_IN_PER_MTOK || 0) + o * Number(process.env.AI_PRICE_OUT_PER_MTOK || 0));
