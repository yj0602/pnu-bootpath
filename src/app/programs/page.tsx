import Link from "next/link";
import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { BasisDialog } from "../../components/basis-dialog";
import { Badge, PageHeading } from "../../components/workspace-ui";
import { describeReferenceModel, referenceModels, stages } from "../../lib/completion-models";
import { trackIds, tracks } from "../../lib/curriculum";
import { trackStages } from "../../lib/goal";
import { programs } from "../../lib/programs";

export const metadata: Metadata = { title: "프로그램" };

const day = 86_400_000;
const starts = programs.map(({ period }) => Date.parse(period[0]));
const ends = programs.map(({ period }) => Date.parse(period[1]));
const first = Math.min(...starts);
const totalDays = (Math.max(...ends) - first) / day + 1;

function barStyle([start, end]: (typeof programs)[number]["period"]) {
  return {
    "--from": `${(Date.parse(start) - first) / day / totalDays * 100}%`,
    "--length": `${((Date.parse(end) - Date.parse(start)) / day + 1) / totalDays * 100}%`,
  } as CSSProperties;
}

export default function ProgramsPage() {
  return (
    <main id="main" className="page">
      <PageHeading title="프로그램" actions={
        <BasisDialog>
          <h3>공통 이수 모델 8개</h3>
          <ul>{referenceModels.map((model) => {
            const { coursework, condition } = describeReferenceModel(model);
            return <li key={model.name}>{model.name}<small>{coursework}{condition && ` · ${condition}`}</small></li>;
          })}</ul>
          <p className="small muted">사업설명 PPT PDF 13–14쪽, 부트캠프 브로슈어 10–11쪽, 2026학년도 이수 신청 안내의 이수모델.</p>
        </BasisDialog>
      } />
      <section aria-labelledby="program-title">
        <h2 id="program-title" className="headline">2026년엔 이런 걸 배워요</h2>
        <p className="hero-lead program-lead">올해 모집은 모두 끝났고, 2027년 일정은 아직 확인되지 않았어요.</p>
        <ul className="program-list">{programs.map((program) => (
          <li key={program.id}>
            <Link href={`/programs/${program.id}`} className="line-color" style={{ "--line": program.color } as CSSProperties}>
              <span className="program-name">
                <strong><span className="line-mark" aria-hidden="true" />{program.title}</strong>
                <span>{program.summary}</span>
              </span>
              <span className="program-tags"><Badge tone="line">{program.format}</Badge><Badge>모집 종료</Badge></span>
              <span className="program-period">
                <span className="program-bar" style={barStyle(program.period)} aria-hidden="true" />
                <span className="numbers">{program.dates}</span>
              </span>
            </Link>
          </li>
        ))}</ul>
      </section>
      <section className="home-section" aria-labelledby="track-title">
        <h2 id="track-title" className="section-title">7개 트랙</h2>
        <ul className="track-list">{trackIds.map((id) => (
          <li key={id} style={{ "--line": tracks[id].color } as CSSProperties}>
            <span className="track-line" aria-hidden="true" />
            <strong>{tracks[id].name}<small>{trackStages(id).map((stage) => stages[stage]).join(" · ")}</small></strong>
            <Link className="text-link" href={`/progress?track=${id}`} aria-label={`${tracks[id].name} 진단하기`}>진단하기</Link>
          </li>
        ))}</ul>
      </section>
    </main>
  );
}
