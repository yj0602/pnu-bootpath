import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, ButtonLink, PageHeading } from "../../../components/workspace-ui";
import { tracks } from "../../../lib/curriculum";
import { stages } from "../../../lib/completion-models";
import { completionRule } from "../../../lib/diagnosis";
import { programs } from "../../../lib/programs";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return programs.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: programs.find((program) => program.id === id)?.title ?? "프로그램" };
}

export default async function ProgramDetail({ params }: Props) {
  const { id } = await params;
  const program = programs.find((item) => item.id === id);
  if (!program) notFound();

  return (
    <main id="main" className="page program-detail line-color" style={{ "--line": program.color } as CSSProperties}>
      <Link href="/programs" className="back-link">← 프로그램</Link>
      <span className="program-stripe" aria-hidden="true" />
      <PageHeading title={program.title} large><Badge tone="line">{program.format}</Badge><Badge>모집 종료</Badge></PageHeading>
      <p className="hero-lead">{program.description}</p>
      <dl className="facts">
        <div><dt>교육 기간</dt><dd className="numbers">{program.dates}</dd></div>
        <div><dt>신청 마감</dt><dd className="numbers">{program.deadline}</dd></div>
        <div><dt>신청 자격</dt><dd>{program.audience}</dd></div>
        <div><dt>이수 인정</dt><dd>{program.recognition}</dd></div>
        <div><dt>다음 회차</dt><dd>개설과 신청 자격 확인 필요</dd></div>
        <div><dt>출처</dt><dd><a className="text-link" href={program.source.url} target="_blank" rel="noreferrer">{program.source.title} ↗</a><br /><span className="small muted">{completionRule.sourceCheckedOn} 확인</span></dd></div>
      </dl>
      <ButtonLink href={`/progress?track=${program.goal.track}&stage=${program.goal.stage}`} variant="primary">{tracks[program.goal.track].name} {stages[program.goal.stage]} 진단하기</ButtonLink>
    </main>
  );
}
