import { diagnosisSources } from "./diagnosis";

// Colors only tell programs and tracks apart. They do not imply that a track recognizes a program.
export const programs = [
  {
    id: "ai-sprint-pbl", color: "#1499c4", summary: "네이버커넥트와 하는 바이브코딩", period: ["2026-06-29", "2026-07-10"], title: "AI 스프린트 PBL", format: "중급 교과형",
    audience: "모든 전공 2~4학년 재학생", dates: "2026.06.29–07.10", deadline: "2026.06.04",
    description: "네이버커넥트가 참여한 바이브코딩 과정. 실시간 온라인 수업은 지정 장소에서 참여하고, 최종 발표는 오프라인으로 진행했습니다.",
    recognition: "2026 클라우드 AI 중급형 이수 조건 1의 필수 과목",
    source: diagnosisSources[3],
  },
  {
    id: "nvidia-deep-learning-pbl", color: "#7fb800", summary: "한컴이노스트림과 하는 135시간 딥러닝", period: ["2026-06-25", "2026-07-20"], title: "NVIDIA 딥러닝 PBL", format: "중급 몰입형",
    audience: "모든 전공 2~4학년 재학생", dates: "2026.06.25–07.20", deadline: "2026.06.04",
    description: "한컴이노스트림이 참여한 과정. 실시간 온라인 교육과 오프라인 교육을 합쳐 총 135시간으로 공지됐습니다.",
    recognition: "중급 몰입형으로 공지됨. 트랙별 인정 범위 확인 필요",
    source: diagnosisSources[3],
  },
  {
    id: "cloud-ai-pbl", color: "#f06a00", summary: "전공 심화 클라우드 AI 과정", period: ["2026-06-29", "2026-07-21"], title: "클라우드 AI PBL", format: "고급 몰입형",
    audience: "컴퓨터공학·인공지능·디자인테크놀로지 전공 3~4학년 재학생", dates: "2026.06.29–07.21", deadline: "2026.05.24",
    description: "AI융합교육원 교육과정에 게시된 클라우드 AI 고급 몰입형 과정입니다.",
    recognition: "고급 몰입형으로 공지됨. 지원 모델 조합과 개인별 인정 범위 확인 필요",
    source: diagnosisSources[1],
  },
] as const;

export type Program = (typeof programs)[number];

export const trackCoverage = [
  { name: "클라우드 AI", color: "#f06a00", verified: true, check: "2026 중급형 이수 조건 1 진단 지원 · 나머지 모델별 적용 확인 필요" },
  { name: "피지컬 AI", color: "#1b7f4b", verified: false, check: "온디바이스·로보틱스 PBL의 트랙 인정 매핑 확인 필요" },
  { name: "생성형 AI", color: "#8a3fbf", verified: false, check: "생성형 AI PBL 회차와 고급 인정 교과목 확인 필요" },
  { name: "XR·공간컴퓨팅", color: "#d6336c", verified: false, check: "XR PBL과 인정 교과목 매핑 확인 필요" },
  { name: "AI융합보안", color: "#0b8a8a", verified: false, check: "보안 PBL과 인정 교과목의 단계 확인 필요" },
  { name: "산업 AI", color: "#a0673d", verified: false, check: "산업공학과 대상 기준과 PBL 인정 범위 확인 필요" },
  { name: "융합 AI", color: "#d9a400", verified: false, check: "초급 교과형과 중급 몰입형의 적용 기준 확인 필요" },
] as const;
