import { simulateCancellation, simulationInputSchema } from "../../../../lib/offering-simulation";

export async function POST(request: Request) {
  const payload = simulationInputSchema.safeParse(await request.json().catch(() => undefined));
  const simulation = payload.success ? simulateCancellation(payload.data) : null;
  if (!simulation) return Response.json({ error: "현재 선택한 계획과 개설 후보를 확인해 주세요." }, { status: 400 });
  return Response.json(simulation, { headers: { "Cache-Control": "no-store" } });
}
