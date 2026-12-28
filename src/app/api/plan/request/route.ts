import { geminiModels } from "../../../../lib/gemini";
import { interpretRequest } from "../../../../lib/plan-interpreter";
import { hasChanges, planRequestSchema, previewChanges, type PlanChanges } from "../../../../lib/plan-request";

export async function POST(request: Request) {
  const payload = planRequestSchema.safeParse(await request.json().catch(() => undefined));
  if (!payload.success) return failure("invalid", 400);
  if (!geminiModels().length) return failure("unavailable", 503);

  const { input, candidateId, text } = payload.data;
  let changes: PlanChanges;
  try {
    changes = await interpretRequest(text, input);
  } catch {
    return failure("unavailable", 503);
  }
  if (!hasChanges(changes)) return failure("no_condition", 422);
  const preview = previewChanges(input, candidateId, changes);
  return preview ? Response.json(preview, { headers: { "Cache-Control": "no-store" } }) : failure("conflicting", 422);
}

function failure(reason: "invalid" | "unavailable" | "no_condition" | "conflicting", status: number) {
  return Response.json({ reason }, { status, headers: { "Cache-Control": "no-store" } });
}
