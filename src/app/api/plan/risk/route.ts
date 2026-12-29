import { planRiskInputSchema, planRisks } from "../../../../lib/plan-risk";

export async function POST(request: Request) {
  const payload = planRiskInputSchema.safeParse(await request.json().catch(() => undefined));
  const risks = payload.success ? payload.data.plans.map((plan) => planRisks(payload.data.input, plan)) : null;
  if (!risks || risks.includes(null)) return Response.json({ error: "현재 계획과 조건을 확인하세요." }, { status: 400 });
  return Response.json(risks, { headers: { "Cache-Control": "no-store" } });
}
