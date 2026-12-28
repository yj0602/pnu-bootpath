import { diagnose, diagnosisInputSchema } from "../../../lib/diagnosis";
import { getDiagnosisExplanation } from "../../../lib/diagnosis-evidence";

export async function POST(request: Request) {
  const input = diagnosisInputSchema.safeParse(await request.json().catch(() => undefined));
  if (!input.success) return Response.json({ error: "과목 기록을 확인해 주세요." }, { status: 400 });
  const explanation = await getDiagnosisExplanation(diagnose(input.data));
  return Response.json(explanation, { headers: { "Cache-Control": "no-store" } });
}
