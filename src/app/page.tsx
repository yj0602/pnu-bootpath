import { TrackList } from "../components/track-list";
import { Badge, ButtonLink } from "../components/workspace-ui";
import { SavedRecord } from "./saved-record";

export default function HomePage() {
  return (
    <main id="main" className="page">
      <section className="hero">
        <div><Badge tone="line">7개 트랙 · 초급형부터 고급형까지</Badge></div>
        <h1>부트캠프 이수 진단과 학기 계획</h1>
        <p className="hero-lead">이수한 과목을 고르면 남은 과목과 2027년 학기별 계획을 계산합니다.</p>
        <div className="hero-actions">
          <ButtonLink variant="primary" className="button--large" href="/progress">이수 진단 시작</ButtonLink>
          <ButtonLink className="button--large" href="/progress?mode=demo">예시로 시작</ButtonLink>
        </div>
      </section>
      <SavedRecord />
      <section className="home-section" aria-labelledby="home-tracks">
        <h2 id="home-tracks" className="section-title">트랙 선택</h2>
        <TrackList />
      </section>
    </main>
  );
}
