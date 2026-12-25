import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PNU BootPath", template: "%s · PNU BootPath" },
  description: "부산대학교 AI 부트캠프 이수 진단과 학기별 로드맵",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <a className="skip-link" href="#main">본문으로</a>
        <header className="site-header">
          <div className="shell header-inner">
            <Link href="/" className="brand">
              <span aria-hidden="true" className="brand-mark"><i /><i /><i /></span>
              <span>PNU <strong>BootPath</strong></span>
            </Link>
            <nav aria-label="주 메뉴" className="site-nav">
              <Link href="/progress" className="nav-link">이수 진단</Link>
              <Link href="/roadmap" className="nav-link">로드맵</Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="shell site-footer">
          <span>PNU BootPath</span>
          <span>부산대학교 AI 부트캠프 공모전 프로토타입</span>
        </footer>
      </body>
    </html>
  );
}
