import type { Metadata } from "next";
import { ModeNav, PageHeading } from "../../components/workspace-ui";
import { diagnose, diagnosisModel, exampleRecords } from "../../lib/diagnosis";
import { ProgressForm } from "./progress-form";

export const metadata: Metadata = { title: "이수 진단" };

export default async function ProgressPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const mode = (await searchParams).mode === "demo" ? "demo" : "manual";
  const initialRecords = mode === "demo" ? [...exampleRecords] : [];

  return (
    <main id="main" className="workspace">
      <PageHeading title="클라우드 AI 이수 진단" subtitle={`${diagnosisModel.scope} · ${diagnosisModel.name}`} />
      <div className="context-toolbar">
        <ModeNav route="/progress" mode={mode} />
        <span className="context-meta">이수 기준 · {diagnosisModel.academicYear}학년도</span>
      </div>
      <ProgressForm
        key={mode}
        mode={mode}
        initialRecords={initialRecords}
        initialDiagnosis={mode === "demo" ? diagnose({ mode, records: initialRecords }) : null}
      />
    </main>
  );
}
