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
            <li>{completionRule.academicYear}학년도 이수 기준을 적용합니다. {planningYear}학년도 규정은 확인되지 않았습니다.</li>
            <li>{mode === "demo"
              ? "개설 학기와 수업 시간은 시연용 예시입니다."
              : "개설 학기는 교육과정표의 권장 학기와 지난 모집을 기준으로 합니다. 실제 개설과 시간은 확인이 필요합니다."}</li>
            <li>135시간 몰입형은 같은 방학에 다른 PBL과 함께 배치하지 않습니다. 수강하려면 신청 후 선발되어야 합니다.</li>
            <li>대체 불가는 그 과목 하나를 못 듣게 되었을 때 현재 조건으로 만들 수 있는 다른 계획이 없다는 뜻입니다. 두 과목 이상을 동시에 못 듣는 경우는 계산하지 않으며, 대체 과목의 개설도 확인이 필요합니다.</li>
            <li>학년별 수강 자격은 계산하지 않습니다. 권장 학년은 이수 진단에 표시합니다.</li>
            <li>수강 중인 과목은 계획 시작 전에 이수한다고 가정합니다.</li>
            <li><a className="text-link" href="https://onestop.pusan.ac.kr/page?menuCD=000000000000335" target="_blank" rel="noreferrer">부산대 수강편람 ↗</a><small>실제 개설과 분반 시간표</small></li>
          </ul>
        </BasisDialog>
      }><ModeNav route="/roadmap" mode={mode} /></PageHeading>
      <RoadmapForm key={`${mode}-${fromDiagnosis}`} mode={mode} fromDiagnosis={fromDiagnosis} initialResult={initialResult} />
    </main>
  );
}
