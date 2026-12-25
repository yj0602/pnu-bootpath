import type { Metadata } from "next";
import Link from "next/link";
import { diagnose, diagnosisModel, exampleRecords } from "../../lib/diagnosis";
import { ProgressForm } from "./progress-form";

export const metadata: Metadata = { title: "이수 진단" };

export default async function ProgressPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const mode = (await searchParams).mode === "demo" ? "demo" : "manual";
  const initialRecords = mode === "demo" ? [...exampleRecords] : [];

  return (
    <main id="main" className="shell workspace">
      <div className="workspace-heading">
        <p className="eyebrow">{diagnosisModel.academicYear}학년도 AI 부트캠프</p>
        <h1>클라우드 AI 이수 진단</h1>
        <p>{diagnosisModel.scope} · {diagnosisModel.name}</p>
      </div>
      <nav className="mode-tabs" aria-label="기록 선택">
        <Link href="/progress" aria-current={mode === "manual" ? "page" : undefined}>내 기록</Link>
        <Link href="/progress?mode=demo" aria-current={mode === "demo" ? "page" : undefined}>예시 기록</Link>
      </nav>
      <ProgressForm
        key={mode}
        mode={mode}
        initialRecords={initialRecords}
        initialDiagnosis={mode === "demo" ? diagnose({ mode, records: initialRecords }) : null}
      />
    </main>
  );
}
