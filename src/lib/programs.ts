import type { Stage } from "./completion-models";
import { sources, type TrackId } from "./curriculum";

type Program = {
  id: string;
  color: string;
  summary: string;
  period: readonly [string, string];
  title: string;
  format: string;
  audience: string;
  dates: string;
  deadline: string;
  description: string;
  recognition: string;
  goal: { track: TrackId; stage: Stage };
  source: { title: string; url: string };
};

// Colors only tell programs and tracks apart.
export const programs: readonly Program[] = [
  {
    id: "generative-ai-pbl", color: "#8a3fbf", summary: "AWS와 만드는 기업 과제 AI 서비스", period: ["2026-12-22", "2027-01-22"], title: "생성형 AI PBL", format: "고급 몰입형",
    audience: "정보컴퓨터공학부·산업공학과 3~4학년 재학생", dates: "2026.12.22–2027.01.22", deadline: "2026.11.15",
    description: "기업이 낸 과제를 생성형 AI 서비스로 만들고 배포까지 해보는 135시간 과정입니다. AWS가 참여합니다.",
    recognition: "생성형 AI 트랙 고급형 2·3의 고급 몰입형 과목",
    goal: { track: "generative-ai", stage: "advanced" }, source: sources.generativePbl,
  },
  {
    id: "on-device-ai-pbl", color: "#1b7f4b", summary: "Jetson 보드에서 돌아가는 비전·언어 모델", period: ["2026-12-29", "2027-01-21"], title: "온디바이스 AI PBL", format: "고급 몰입형",
    audience: "정보컴퓨터공학부·산업공학과 3~4학년 재학생", dates: "2026.12.29–2027.01.21", deadline: "2026.12.06 (추가 모집)",
    description: "NVIDIA Jetson Orin Nano에서 컴퓨터 비전과 로컬 언어 모델을 결합해 배포하는 과정입니다. NVIDIA와 한컴이노스트림이 참여합니다.",
    recognition: "피지컬 AI 트랙 고급형 2·3의 고급 몰입형 과목",
    goal: { track: "physical-ai", stage: "advanced" }, source: sources.onDevicePbl,
  },
  {
    id: "ai-sprint-pbl", color: "#1499c4", summary: "네이버커넥트와 하는 바이브코딩", period: ["2026-06-29", "2026-07-10"], title: "AI 스프린트 PBL", format: "중급 교과형",
    audience: "모든 전공 2~4학년 재학생", dates: "2026.06.29–07.10", deadline: "2026.06.04",
    description: "네이버커넥트가 참여한 바이브코딩 과정. 실시간 온라인 수업은 지정 장소에서 참여하고, 최종 발표는 오프라인으로 진행했습니다.",
    recognition: "모든 트랙의 중급 교과형 과목. 중급형 1에서는 필수이고 중급형 2와 고급형에서는 필수가 아닙니다.",
    goal: { track: "cloud-ai", stage: "intermediate" }, source: sources.summerPbl,
  },
  {
    id: "nvidia-deep-learning-pbl", color: "#7fb800", summary: "한컴이노스트림과 하는 135시간 딥러닝", period: ["2026-06-25", "2026-07-20"], title: "NVIDIA 딥러닝 PBL", format: "중급 몰입형",
    audience: "모든 전공 2~4학년 재학생", dates: "2026.06.25–07.20", deadline: "2026.06.04",
    description: "한컴이노스트림이 참여한 과정. 실시간 온라인 교육과 오프라인 교육을 합쳐 총 135시간으로 공지됐습니다.",
    recognition: "융합 AI 트랙은 이 과목 하나로 중급형 2를 채울 수 있습니다. 다른 트랙에서 인정되는지는 확인이 필요합니다.",
    goal: { track: "convergence-ai", stage: "intermediate" }, source: sources.summerPbl,
  },
  {
    id: "cloud-ai-pbl", color: "#f06a00", summary: "전공 심화 클라우드 AI 과정", period: ["2026-06-29", "2026-07-21"], title: "클라우드 AI PBL", format: "고급 몰입형",
    audience: "컴퓨터공학·인공지능·디자인테크놀로지 전공 3~4학년 재학생", dates: "2026.06.29–07.21", deadline: "2026.05.24",
    description: "AI융합교육원 교육과정에 게시된 클라우드 AI 고급 몰입형 과정입니다.",
    recognition: "클라우드 AI 트랙 고급형 2·3의 고급 몰입형 과목",
    goal: { track: "cloud-ai", stage: "advanced" }, source: sources.curriculum,
  },
];
