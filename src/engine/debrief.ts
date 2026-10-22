// Conversational cognitive debrief powered by Claude. The browser calls the API
// directly with a key the user supplies; only the structured summary below is sent.

import Anthropic from "@anthropic-ai/sdk";
import { contributions, decisionStyle, scores, tagName, tagStats, weakCombos } from "./profile";
import type { Session } from "./session";
import { DOMAIN_INFO, DOMAINS } from "./types";

export const DEBRIEF_MODEL = "claude-opus-5-5";

export function sessionSummary(s: Session) {
  const sc = scores(s);
  const style = decisionStyle(s);
  const contrib = contributions(s);
  return {
    overall: { iq: sc.iq, ci95: [sc.ciLow, sc.ciHigh], percentile: Math.round(sc.percentile) },
    domains: DOMAINS.filter((d) => sc.domains[d]).map((d) => ({ domain: DOMAIN_INFO[d].name, ...sc.domains[d]! })),
    decisionStyle: {
      persona: style.persona,
      medianPaceVsTypical: +style.pace.toFixed(2),
      revisionsPerItem: +style.revisionsPerItem.toFixed(2),
      medianFirstActionSec: +style.firstActionSec.toFixed(1),
      slipRateOnEasierItems: +style.slipRate.toFixed(2),
      successRateOnHarderItems: +style.stretchRate.toFixed(2),
      constructiveAccuracy: style.constructiveAccuracy,
      multipleChoiceAccuracy: style.choiceAccuracy,
    },
    ruleTypes: tagStats(s).map((t) => ({ rule: tagName(t.tag), n: t.n, correct: t.observed, expected: +t.expected.toFixed(2) })),
    weakCombinations: weakCombos(s).map((c) => ({ combo: c.combo.split(" + ").map(tagName).join(" + "), missed: c.miss, of: c.n })),
    items: s.results.map((r, i) => ({
      n: i + 1,
      domain: r.item.domain,
      type: r.item.label,
      difficulty: +r.item.b.toFixed(2),
      correct: r.correct,
      skipped: r.skipped,
      seconds: +(r.rtMs / 1000).toFixed(1),
      firstActionSec: +(r.firstActionMs / 1000).toFixed(1),
      revisions: r.revisions,
      steps: r.steps,
      rules: r.item.explain,
      influence: +(contrib[r.item.domain].find((c) => c.result === r)?.weight ?? 0).toFixed(2),
    })),
  };
}

const SYSTEM = `You are the cognitive analyst inside Aether IQ, a reasoning assessment app. You receive a structured JSON summary of one session: ability estimates (IQ scale, mean 100, SD 15, provisional calibration, not a clinical test), per-domain indices, rule-type accuracy versus what the person's ability predicts, decision-process metrics (pace, revisions, first-action latency, slips) and per-item data including the rules each item used.

Write a warm, specific and honest debrief. Ground every claim in the data you were given and cite the numbers that support it; do not invent observations. Name concrete rule types and combinations (for example "distribution + 90° rotation") rather than generic advice. Explain the thinking pattern the process data suggests, then give two or three practical strategies the person can use on the next session. Keep the opening debrief under about 250 words, use short paragraphs or a few bullets, and do not overstate what an educational estimate can say about a person. In follow-up turns, answer the person's questions conversationally and briefly.`;

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export async function askClaude(apiKey: string, s: Session, history: ChatTurn[]): Promise<string> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const opening = `Here is my session data:\n\n${JSON.stringify(sessionSummary(s))}\n\nPlease give me my cognitive debrief.`;
  const messages = [{ role: "user" as const, content: opening }, ...history.map((t) => ({ role: t.role, content: t.text }))];
  const response = await client.beta.messages.create({
    model: DEBRIEF_MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
  });
  if (response.stop_reason === "refusal") return "Claude declined to analyse this request. Your local analysis above is still available.";
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
  return text || "Claude returned an empty reply — try again in a moment.";
}

export function describeError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "That API key was rejected. Check it in Settings.";
  if (e instanceof Anthropic.RateLimitError) return "Rate limited — wait a few seconds and try again.";
  if (e instanceof Anthropic.APIConnectionError) return "Couldn't reach the Claude API. Check your connection.";
  if (e instanceof Anthropic.APIError) return `Claude API error (${e.status ?? "?"}): ${e.message}`;
  return e instanceof Error ? e.message : String(e);
}
