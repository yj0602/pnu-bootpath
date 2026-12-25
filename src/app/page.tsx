import Link from "next/link";

export default function HomePage() {
  return (
    <main id="main" className="shell landing">
      <section className="landing-hero">
        <div>
          <p className="eyebrow">2026학년도 부산대학교 AI 부트캠프</p>
          <h1>이수까지 남은<br />과목을 확인하세요</h1>
          <p className="hero-copy">
            수강 기록을 입력하면 클라우드 AI 중급형 요건에서 채운 부분과 다음에 필요한 과목을 보여드립니다.
          </p>
          <div className="button-group">
            <Link href="/progress?mode=demo" className="button primary">예시로 시작 <span aria-hidden="true">→</span></Link>
            <Link href="/progress" className="button secondary">내 기록으로 시작</Link>
          </div>
        </div>
        <aside className="hero-preview" aria-label="현재 지원하는 진단">
          <div className="preview-top">현재 지원하는 진단</div>
          <h2>클라우드 AI</h2>
          <p>중급형 이수 조건 1</p>
          <div className="preview-requirements">
            <div><span>인정 교과목</span><strong>3과목</strong></div>
            <div><span>필수 과목</span><strong>AI 스프린트 PBL</strong></div>
            <div><span>2026학년도 수강분</span><strong>2과목 이상</strong></div>
          </div>
          <p className="preview-scope">정보컴퓨터공학부 컴퓨터공학전공 기준</p>
        </aside>
      </section>
    </main>
  );
}
