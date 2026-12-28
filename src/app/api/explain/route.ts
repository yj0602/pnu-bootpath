import { diagnose, diagnosisInputSchema } from "../../../lib/diagnosis";
import { getDiagnosisExplanation } from "../../../lib/diagnosis-summary";

export async function POST(request: Request) {
  const input = diagnosisInputSchema.safeParse(await request.json().catch(() => undefined));
  if (!input.success) return Response.json({ error: "과목 기록을 확인하세요." }, { status: 400 });
  const explanation = await getDiagnosisExplanation(diagnose(input.data), input.data.records);
  return Response.json(explanation, { headers: { "Cache-Control": "no-store" } });
}
