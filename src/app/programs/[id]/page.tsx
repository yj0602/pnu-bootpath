import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, ButtonLink, PageHeading, SourceDisclosure } from "../../../components/workspace-ui";
import { diagnosisModel } from "../../../lib/diagnosis";
import { programs } from "../../../lib/programs";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return programs.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: programs.find((program) => program.id === id)?.title ?? "프로그램 탐색" };
}

export default async function ProgramDetail({ params }: Props) {
  const { id } = await params;
  const program = programs.find((item) => item.id === id);
  if (!program) notFound();

  return (
    <main id="main" className="workspace">
      <PageHeading title={program.title} subtitle={`2026학년도 여름계절학기 · ${program.format}`}
        actions={<ButtonLink href="/programs">모집 기록 비교</ButtonLink>} />
      <div className="workspace-grid program-grid">
        <section aria-labelledby="session-title">
          <div className="section-heading"><h2 id="session-title">모집 회차</h2><Badge>모집 종료</Badge></div>
          <dl className="reference-rows">
            <div><dt>교육 내용</dt><dd>{program.description}</dd></div>
            <div><dt>교육기간</dt><dd className="numbers">{program.dates}</dd></div>
            <div><dt>신청 마감</dt><dd className="numbers">{program.deadline}</dd></div>
            <div><dt>신청 자격</dt><dd>{program.audience}</dd></div>
            <div><dt>다음 회차</dt><dd>개설 및 신청 자격 확인 필요</dd></div>
          </dl>
        </section>
        <section className="inspector" aria-labelledby="recognition-title">
          <h2 id="recognition-title">이수 인정</h2><p>{program.recognition}</p>
          {program.id === "ai-sprint-pbl" && <ButtonLink href="/progress?mode=demo" variant="ghost">예시 진단에서 요건 확인</ButtonLink>}
        </section>
      </div>
      <SourceDisclosure title="확인한 공식 자료">
        <p>2026학년도 회차 · 확인일 {diagnosisModel.sourceCheckedOn}</p>
        <ul><li><a href={program.source.url} target="_blank" rel="noreferrer">{program.source.title} ↗</a></li></ul>
      </SourceDisclosure>
    </main>
  );
}
