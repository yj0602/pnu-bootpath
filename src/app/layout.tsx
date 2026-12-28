import type { Metadata } from "next";
import { WorkspaceShell } from "../components/workspace-shell";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import "./workspace.css";
import "./planning.css";

export const metadata: Metadata = {
  title: { default: "PNU BootPath", template: "%s · PNU BootPath" },
  description: "부산대학교 AI 부트캠프 이수 진단과 학기별 로드맵",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <WorkspaceShell>{children}</WorkspaceShell>
      </body>
    </html>
  );
}
