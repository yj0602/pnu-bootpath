import { diagnose, diagnosisInputSchema } from "../../../lib/diagnosis";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = diagnosisInputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "과목 상태와 수강 학년도를 확인해 주세요." }, { status: 400 });
  }

  return Response.json(diagnose(parsed.data), {
    headers: { "Cache-Control": "no-store" },
  });
}
