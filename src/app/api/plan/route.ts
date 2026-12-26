import { generateRoadmap, roadmapInputSchema } from "../../../lib/roadmap";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = roadmapInputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "학기 범위, 학점 한도, 시간 및 이수 기록을 확인해 주세요." }, { status: 400 });
  }

  const candidateId = new URL(request.url).searchParams.get("candidate");
  return Response.json(generateRoadmap(parsed.data, candidateId ?? undefined), {
    headers: { "Cache-Control": "no-store" },
  });
}
