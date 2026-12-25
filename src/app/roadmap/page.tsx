import type { Metadata } from "next";
import { ModeNav, PageHeading } from "../../components/workspace-ui";
import { diagnosisModel, exampleRecords } from "../../lib/diagnosis";
import { generateRoadmap } from "../../lib/roadmap";
import { planningYear } from "../../lib/roadmap-catalog";
import { initialPlanningWindow } from "../../lib/roadmap-view";
import { RoadmapForm } from "./roadmap-form";

export const metadata: Metadata = { title: "학기별 로드맵" };

export default async function RoadmapPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[]; source?: string | string[] }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "demo" ? "demo" : "manual";
  const fromDiagnosis = params.source === "diagnosis";
  const initialResult = mode === "demo" && !fromDiagnosis
    ? generateRoadmap({ mode, records: [...exampleRecords], ...initialPlanningWindow })
    : null;

  return (
    <main id="main" className="workspace">
      <PageHeading title="학기별 로드맵" subtitle={`${diagnosisModel.track} · ${diagnosisModel.name}`} />
      <div className="context-toolbar">
        <ModeNav route="/roadmap" mode={mode} />
        <span className="context-meta">{planningYear}학년도 · {diagnosisModel.academicYear} 기준</span>
      </div>
      <RoadmapForm key={`${mode}-${fromDiagnosis}`} mode={mode} fromDiagnosis={fromDiagnosis} initialResult={initialResult} />
    </main>
  );
}
