import Link from "next/link";
import type { Metadata } from "next";
import { Badge, ButtonLink, Icon, PageHeading, SourceDisclosure } from "../../components/workspace-ui";
import { diagnosisSources } from "../../lib/diagnosis";
import { describeReferenceModel, referenceModels } from "../../lib/completion-models";
import { programs, trackCoverage } from "../../lib/programs";

export const metadata: Metadata = { title: "프로그램 탐색" };

export default function ProgramsPage() {
  return (
    <main id="main" className="workspace">
      <PageHeading title="프로그램 탐색" subtitle="트랙별 지원 범위와 2026학년도 모집 기록을 확인하세요." />
      <div className="workspace-grid program-grid">
        <section aria-labelledby="program-title">
          <div className="section-heading"><div><h2 id="program-title">모집 기록 비교</h2><p>공식 공고에서 확인한 종료 회차입니다. 다음 모집 일정은 확인이 필요합니다.</p></div></div>
          <ul className="program-list">{programs.map((program) => (
            <li key={program.id}>
              <Link href={`/programs/${program.id}`} className="program-title-link">
                <span><strong>{program.title}</strong><small>{program.format}</small></span><Badge>모집 종료</Badge><Icon name="arrow" />
              </Link>
              <dl className="reference-rows">
                <div><dt>교육기간</dt><dd className="numbers">{program.dates}</dd></div>
                <div><dt>대상</dt><dd>{program.audience}</dd></div>
                <div><dt>이수 인정</dt><dd>{program.recognition}</dd></div>
              </dl>
            </li>
          ))}</ul>
        </section>
        <section className="inspector" aria-labelledby="track-title">
          <div className="section-heading"><div><h2 id="track-title">트랙별 검증 범위</h2><p>과목 인정과 모델 적용 범위를 확인한 뒤 진단에 반영합니다.</p></div></div>
          <ul className="record-list program-tracks">{trackCoverage.map(({ name, verified, check }) => (
            <li key={name}><span><strong>{name}</strong><small>{check}</small></span>{verified && <Badge tone="primary">일부 지원</Badge>}</li>
          ))}</ul>
          <ButtonLink variant="ghost" href="/progress?mode=demo">클라우드 AI 예시 진단 <Icon name="arrow" /></ButtonLink>
        </section>
      </div>
      <SourceDisclosure title="두 참조 자료의 공통 이수 모델 8개">
        <p>사업설명 PPT PDF 13–14쪽과 부트캠프 브로슈어 10–11쪽의 모델입니다. 개별 트랙의 적용 여부와 인정 과목은 별도 확인해야 합니다.</p>
        <dl className="evidence-list">{referenceModels.map((model) => {
          const { coursework, condition } = describeReferenceModel(model);
          return <div key={model.name}><dt>{model.name}</dt><dd>{coursework}{condition && ` · ${condition}`}</dd></div>;
        })}</dl>
        <p><a href={diagnosisSources[1].url} target="_blank" rel="noreferrer">AI융합교육원 교육과정 ↗</a></p>
      </SourceDisclosure>
    </main>
  );
}
