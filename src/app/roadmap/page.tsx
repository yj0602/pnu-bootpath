import type { Metadata } from "next";
import { BasisDialog } from "../../components/basis-dialog";
import { ModeNav, PageHeading } from "../../components/workspace-ui";
import { completionRule, exampleRecords } from "../../lib/diagnosis";
import { defaultGoal } from "../../lib/goal";
import { generateRoadmap } from "../../lib/roadmap";
import { planningYear } from "../../lib/roadmap-catalog";
import { initialPlanningWindow } from "../../lib/roadmap-view";
import { RoadmapForm } from "./roadmap-form";

export const metadata: Metadata = { title: "로드맵" };

export default async function RoadmapPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[]; source?: string | string[] }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "demo" ? "demo" : "manual";
  const fromDiagnosis = params.source === "diagnosis";
  const initialResult = mode === "demo" && !fromDiagnosis
    ? generateRoadmap({ mode, goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow })
    : null;

  return (
    <main id="main" className="page">
      <PageHeading title="로드맵" actions={
        <BasisDialog>
          <h3>이 계획의 가정</h3>
          <ul>
            <li>{planningYear}학년도 규정이 확인되기 전이라 {completionRule.academicYear}학년도 기준을 적용했어요.</li>
            <li>{mode === "demo"
              ? "개설 학기와 수업 시간은 시연용 예시예요."
              : "개설 학기는 교육과정표의 권장 학기와 지난 모집을 참고했어요. 실제 개설과 시간은 확인이 필요해요."}</li>
            <li>방학 몰입형은 135시간 과정이라 같은 방학에 다른 PBL과 함께 넣지 않았어요. 신청 후 선발돼야 들을 수 있어요.</li>
            <li>학년별 수강 자격은 계산하지 않아요. 진단 화면의 권장 학년을 확인하세요.</li>
            <li>듣는 중인 과목은 계획 시작 전에 마친다고 가정했어요.</li>
            <li><a className="text-link" href="https://onestop.pusan.ac.kr/page?menuCD=000000000000335" target="_blank" rel="noreferrer">부산대 수강편람 ↗</a><small>실제 개설과 분반 시간표</small></li>
          </ul>
        </BasisDialog>
      }><ModeNav route="/roadmap" mode={mode} /></PageHeading>
      <RoadmapForm key={`${mode}-${fromDiagnosis}`} mode={mode} fromDiagnosis={fromDiagnosis} initialResult={initialResult} />
    </main>
  );
}
