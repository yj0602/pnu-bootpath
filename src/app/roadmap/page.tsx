import type { Metadata } from "next";
import Link from "next/link";
import { diagnosisModel } from "../../lib/diagnosis";
import { planningYear } from "../../lib/roadmap-catalog";
import { RoadmapForm } from "./roadmap-form";

export const metadata: Metadata = { title: "학기별 로드맵" };

export default async function RoadmapPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[]; source?: string | string[] }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "demo" ? "demo" : "manual";
  const fromDiagnosis = params.source === "diagnosis";

  return (
    <main id="main" className="shell workspace">
      <div className="workspace-heading">
        <p className="eyebrow">{planningYear}학년도 수강 계획</p>
        <h1>학기별 로드맵</h1>
        <p>{diagnosisModel.track} · {diagnosisModel.name}</p>
      </div>
      <nav className="mode-tabs" aria-label="기록 선택">
        <Link href="/roadmap" aria-current={mode === "manual" ? "page" : undefined}>내 기록</Link>
        <Link href="/roadmap?mode=demo" aria-current={mode === "demo" ? "page" : undefined}>예시 기록</Link>
      </nav>
      <RoadmapForm key={`${mode}-${fromDiagnosis}`} mode={mode} fromDiagnosis={fromDiagnosis} />
    </main>
  );
}
