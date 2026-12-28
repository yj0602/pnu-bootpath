import { z } from "zod";

const providerResponse = z.object({
  candidates: z.array(z.object({ finishReason: z.literal("STOP"), content: z.object({
    parts: z.array(z.object({ text: z.string(), thought: z.boolean().optional() })),
  }) })).min(1),
});

// Take over in order when the configured model is overloaded, rate limited, or too slow.
const fallbackModels = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
// A model that just failed is tried last for a minute, so that the next request does not wait for it again.
const restMilliseconds = 60_000;
const restingUntil = new Map<string, number>();

export function geminiModels() {
  const model = process.env.GEMINI_MODEL;
  if (!process.env.GEMINI_API_KEY || !model || !/^gemini-[\w.-]+$/.test(model)) return [];
  const resting = (id: string) => (restingUntil.get(id) ?? 0) > Date.now();
  return [...new Set([model, ...fallbackModels])].sort((left, right) => Number(resting(left)) - Number(resting(right)));
}

// Returns the parsed JSON answer. Throws when no model answers. Callers must validate the content.
// Each timeout allows one model to be tried, so their sum is the longest a user waits.
export async function generateJson(prompt: string, responseSchema: object, timeouts = [4000, 5000, 7000]): Promise<unknown> {
  let failure: unknown = new Error("Gemini is not configured");
  for (const [index, model] of geminiModels().slice(0, timeouts.length).entries()) {
    let answer: unknown;
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
        signal: AbortSignal.timeout(timeouts[index]),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            // Thinking tokens count toward this limit.
            maxOutputTokens: 2048,
            thinkingConfig: { thinkingLevel: "low" },
            responseSchema,
          },
        }),
      });
      if (!response.ok) throw new Error(`Gemini responded with ${response.status}`);
      answer = await response.json();
    } catch (error) {
      failure = error;
      restingUntil.set(model, Date.now() + restMilliseconds);
      continue;
    }
    const { candidates } = providerResponse.parse(answer);
    return JSON.parse(candidates[0].content.parts.filter(({ thought }) => !thought).map(({ text }) => text).join(""));
  }
  throw failure;
}
