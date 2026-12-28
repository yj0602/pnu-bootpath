import { groupIds, type Group, type ModelId } from "./completion-models";

export const termIds = ["spring", "summer", "fall", "winter"] as const;
export type TermId = (typeof termIds)[number];

export const sources = {
  application: { title: "2026학년도 트랙 이수 신청 안내", detail: "이수모델, 수강연도 기준, 교과형 PBL 목록", url: "https://ie.pusan.ac.kr/bbs/ie/182/1490596/artclView.do" },
  curriculum: { title: "AI융합교육원 부트캠프 교육과정", detail: "트랙별 인정 교과목", url: "https://swedu.pusan.ac.kr/swedu/16181/subview.do" },
  guide: { title: "부트캠프 트랙 이수 가이드", detail: "학교 자가진단. 트랙별 과목과 이수 모델", url: "https://swcss.pusan.ac.kr/my-page/completion-planner" },
  cse: { title: "컴퓨터공학전공 2026학년도 교육과정표", detail: "권장 학기와 학점", url: "https://ace.pusan.ac.kr/cse/14274/subview.do" },
  ai: { title: "인공지능전공 2026학년도 교육과정표", detail: "권장 학기와 학점", url: "https://ace.pusan.ac.kr/cse/14275/subview.do" },
  ie: { title: "산업공학과 2026년 교육과정표", detail: "권장 학기와 학점", url: "https://ie.pusan.ac.kr/ie/5843/subview.do" },
  summerPbl: { title: "2026학년도 여름계절학기 PBL 모집 안내", detail: "AI 스프린트·딥러닝 PBL 회차", url: "https://swedu.pusan.ac.kr/bbs/swedu/2265/1441931/artclView.do" },
  generativePbl: { title: "2026학년도 겨울 생성형 AI PBL 모집 안내", detail: "생성형 AI PBL 회차", url: "https://swedu.pusan.ac.kr/bbs/swedu/2265/1468319/artclView.do" },
  onDevicePbl: { title: "2026학년도 겨울 온디바이스 AI PBL 모집 안내", detail: "온디바이스 AI PBL 회차", url: "https://swedu.pusan.ac.kr/bbs/swedu/2265/1468297/artclView.do" },
} as const;

type SourceId = keyof typeof sources;

type Course = {
  name: string;
  credits: number;
  terms: readonly TermId[];
  source: SourceId;
  pbl?: "aiSprint" | "other";
  // The official documents name the course but not when it runs.
  termUnknown?: true;
};

function course(name: string, terms: TermId | readonly TermId[], source: SourceId, extra: Partial<Course> = {}): Course {
  return { name, credits: 3, terms: typeof terms === "string" ? [terms] : terms, source, ...extra };
}

const otherPbl = { pbl: "other" } as const;
const unscheduled = { termUnknown: true } as const;

// Terms come from the 2026 department curricula or from actual 2026 program runs.
// Industrial and convergence courses keep their own IDs because another department runs them.
const catalog = {
  "ai-sprint-pbl": course("AI 스프린트 PBL", "summer", "summerPbl", { pbl: "aiSprint" }),

  "intro-ai": course("인공지능개론", "fall", "cse"),
  "ai-programming": course("AI프로그래밍", "fall", "cse"),
  "computer-algorithms": course("컴퓨터알고리즘", "spring", "cse"),
  "computer-networks": course("컴퓨터네트워크", "fall", "cse"),
  "machine-learning": course("머신러닝", "spring", "cse"),
  "data-mining": course("데이터마이닝", "fall", "cse"),
  "information-security": course("정보보안", "spring", "cse"),
  "visual-computing": course("시각컴퓨팅", "spring", "ai"),
  "reinforcement-learning": course("강화학습개론", "fall", "ai"),
  "deep-learning-programming": course("딥러닝프로그래밍", "fall", "ai"),

  "embedded-systems": course("임베디드시스템설계및실험", "fall", "cse", { ...otherPbl, credits: 2 }),
  "cloud-computing": course("클라우드컴퓨팅", "spring", "cse"),
  "quantum-computing": course("양자컴퓨팅및정보의기초", "fall", "cse"),
  "iot-platform": course("지능형IoT플랫폼", "fall", "cse", otherPbl),
  "internet-of-things": course("사물인터넷", "spring", "cse"),
  "graph-data-analysis": course("그래프데이터분석", "fall", "ai"),
  "generative-models": course("생성모델", "spring", "ai"),
  "natural-language-processing": course("자연어처리", "spring", "ai"),
  "multimodal-deep-learning": course("멀티모달딥러닝", "fall", "ai"),
  "capstone-design": course("캡스톤디자인", ["spring", "fall"], "cse", otherPbl),
  "computer-graphics": course("컴퓨터그래픽스", "fall", "cse"),
  "virtual-reality": course("가상현실개론", "spring", "ai"),
  "human-computer-interaction": course("인간컴퓨팅상호작용", "fall", "ai"),
  "network-security": course("네트워크보안", "fall", "cse"),
  "blockchain": course("블록체인", "spring", "cse"),
  "ai-security": course("인공지능보안", "spring", "cse"),
  "mobility-security": course("모빌리티보안", "fall", "cse"),

  "industrial-data-science": course("산업데이터과학", "fall", "ie"),
  "manufacturing-engineering": course("제조공학", "spring", "ie"),
  "operations-management": course("생산운영관리", "fall", "ie"),
  "ie-data-mining": course("데이터마이닝", "spring", "ie"),
  "ie-intro-ai": course("인공지능개론", "fall", "ie"),
  "quality-management": course("품질경영", "fall", "ie"),
  "supply-chain-management": course("공급사슬관리", "spring", "ie"),
  "smart-manufacturing": course("스마트제조", "spring", "ie", otherPbl),
  "ie-deep-learning": course("딥러닝", "spring", "ie", otherPbl),
  "ie-reinforcement-learning": course("강화학습개론", "fall", "ie", otherPbl),

  "convergence-data-mining": course("데이터마이닝(융합)", ["spring", "fall"], "curriculum", unscheduled),
  "ai-community-problem-solving": course("AI활용과 지역사회 문제해결", ["spring", "fall"], "curriculum", unscheduled),
  "nvidia-deep-learning-pbl": course("NVIDIA 딥러닝 PBL", "summer", "summerPbl"),
  "data-analysis-pbl": course("데이터분석 PBL", ["summer", "winter"], "curriculum", unscheduled),

  "cloud-ai-pbl": course("클라우드 AI PBL", "summer", "curriculum"),
  "on-device-ai-pbl": course("온디바이스 AI PBL", "winter", "onDevicePbl"),
  "robotics-ai-pbl": course("로보틱스 AI PBL", ["summer", "winter"], "curriculum", unscheduled),
  "generative-ai-pbl": course("생성형 AI PBL", "winter", "generativePbl"),
  "xr-pbl": course("XR PBL", ["summer", "winter"], "curriculum", unscheduled),
  "security-ai-pbl": course("AI융합보안 PBL", ["summer", "winter"], "curriculum", unscheduled),
  "industrial-ai-pbl": course("산업 AI PBL", ["summer", "winter"], "curriculum", unscheduled),
};

export type CourseId = keyof typeof catalog;
export const courses: Record<CourseId, Course> = catalog;
export const courseIds = Object.keys(catalog) as [CourseId, ...CourseId[]];

// Approved courses per stage group. The value tells students when the course is recommended.
type TrackCourses = Partial<Record<Group, Partial<Record<CourseId, string>>>>;

const majorIntroductory = { "intro-ai": "정컴 3-2 · AI전공 2-2", "ai-programming": "권장 2-2" };
const sprint = { "ai-sprint-pbl": "2026 여름 운영" };
const systemsIntermediate = {
  ...sprint, "computer-algorithms": "권장 3-1", "computer-networks": "권장 3-2", "machine-learning": "권장 4-1", "data-mining": "권장 4-2",
};
const capstone = { "capstone-design": "권장 4학년 · 교과형 PBL" };
const unknownRun = "운영 시기 확인 필요";
const recordedIntensive = { "nvidia-deep-learning-pbl": "2026 여름 운영 종료" };

// Colors follow the track page of the official 2026 briefing (PDF p.7).
const trackCatalog = {
  "cloud-ai": {
    name: "클라우드 AI", color: "#c2255c", audience: "정보컴퓨터공학부·인공지능전공", finishedIntensiveOnly: true,
    required: { "intermediate-1": ["computer-algorithms"] },
    courses: {
      introductoryCourse: majorIntroductory,
      intermediateCourse: systemsIntermediate,
      advancedCourse: { "embedded-systems": "권장 3-2 · 교과형 PBL", "cloud-computing": "권장 4-1", "quantum-computing": "권장 4-2", "iot-platform": "권장 4-2 · 교과형 PBL" },
      intermediateIntensive: recordedIntensive,
      advancedIntensive: { "cloud-ai-pbl": "2026 여름 운영" },
    },
  },
  "physical-ai": {
    name: "피지컬 AI", color: "#c9342b", audience: "정보컴퓨터공학부·인공지능전공", finishedIntensiveOnly: true,
    courses: {
      introductoryCourse: majorIntroductory,
      intermediateCourse: systemsIntermediate,
      advancedCourse: { "embedded-systems": "권장 3-2 · 교과형 PBL", "internet-of-things": "권장 4-1", "reinforcement-learning": "권장 4-2", "iot-platform": "권장 4-2 · 교과형 PBL" },
      intermediateIntensive: recordedIntensive,
      advancedIntensive: { "on-device-ai-pbl": "2026 겨울 운영", "robotics-ai-pbl": unknownRun },
    },
  },
  "generative-ai": {
    name: "생성형 AI", color: "#25803e", audience: "정보컴퓨터공학부·인공지능전공", finishedIntensiveOnly: true,
    courses: {
      introductoryCourse: majorIntroductory,
      intermediateCourse: { ...sprint, "computer-algorithms": "권장 3-1", "machine-learning": "권장 3-1", "data-mining": "권장 3-2", "visual-computing": "권장 4-1", "reinforcement-learning": "권장 4-2" },
      advancedCourse: { "graph-data-analysis": "권장 3-2", "generative-models": "권장 4-1", "natural-language-processing": "권장 4-1", "multimodal-deep-learning": "권장 4-2", ...capstone },
      intermediateIntensive: recordedIntensive,
      advancedIntensive: { "generative-ai-pbl": "2026 겨울 운영" },
    },
  },
  "xr": {
    name: "XR·공간컴퓨팅", color: "#0a8080", audience: "정보컴퓨터공학부·인공지능전공", finishedIntensiveOnly: true,
    required: { "introductory-1": ["ai-programming"] },
    courses: {
      introductoryCourse: majorIntroductory,
      intermediateCourse: { ...sprint, "computer-algorithms": "권장 3-1", "machine-learning": "권장 3-1", "data-mining": "권장 3-2", "deep-learning-programming": "권장 3-2", "visual-computing": "권장 4-1" },
      advancedCourse: { "computer-graphics": "권장 3-2", "virtual-reality": "권장 4-1", "human-computer-interaction": "권장 4-2", ...capstone },
      intermediateIntensive: recordedIntensive,
      advancedIntensive: { "xr-pbl": unknownRun },
    },
  },
  "security-ai": {
    name: "AI융합보안", color: "#1679b3", audience: "정보컴퓨터공학부·인공지능전공", finishedIntensiveOnly: true,
    courses: {
      introductoryCourse: majorIntroductory,
      intermediateCourse: { ...sprint, "computer-algorithms": "권장 3-1", "information-security": "권장 3-1", "machine-learning": "권장 4-1", "data-mining": "권장 4-2" },
      advancedCourse: { "network-security": "권장 3-2", "blockchain": "권장 4-1", "ai-security": "권장 4-1", "mobility-security": "권장 4-2", ...capstone },
      intermediateIntensive: recordedIntensive,
      advancedIntensive: { "security-ai-pbl": unknownRun },
    },
  },
  "industrial-ai": {
    name: "산업 AI", color: "#2f5fc4", audience: "산업공학과", finishedIntensiveOnly: true,
    courses: {
      introductoryCourse: { "industrial-data-science": "권장 2-2" },
      intermediateCourse: { ...sprint, "manufacturing-engineering": "권장 2-1", "operations-management": "권장 2-2", "ie-data-mining": "권장 3-1", "ie-intro-ai": "권장 3-2", "quality-management": "권장 3-2" },
      advancedCourse: { "supply-chain-management": "권장 3-1", "smart-manufacturing": "권장 4-1 · 교과형 PBL", "ie-deep-learning": "권장 4-1 · 교과형 PBL", "ie-reinforcement-learning": "권장 4-2 · 교과형 PBL" },
      intermediateIntensive: recordedIntensive,
      advancedIntensive: { "industrial-ai-pbl": unknownRun },
    },
  },
  "convergence-ai": {
    name: "융합 AI", color: "#6b2fa3", audience: "모든 전공",
    courses: {
      introductoryCourse: { "convergence-data-mining": "개설 학기 확인 필요", "ai-community-problem-solving": "교양 · 개설 학기 확인 필요" },
      intermediateCourse: sprint,
      intermediateIntensive: { "nvidia-deep-learning-pbl": "2026 여름 운영 · 재개설 미확인", "data-analysis-pbl": unknownRun },
    },
  },
} as const satisfies Record<string, Track>;

export type TrackId = keyof typeof trackCatalog;
// required: courses the school's completion guide makes mandatory for one model of the track.
// finishedIntensiveOnly: the 2026 intermediate intensive course counts once finished, but new plans leave it out.
export type Track = { name: string; color: string; audience: string; finishedIntensiveOnly?: true; required?: Partial<Record<ModelId, readonly CourseId[]>>; courses: TrackCourses };
export const tracks: Record<TrackId, Track> = trackCatalog;
export const trackIds = Object.keys(trackCatalog) as [TrackId, ...TrackId[]];

export function trackCourseIds(trackId: TrackId, group: Group) {
  return Object.keys(tracks[trackId].courses[group] ?? {}) as CourseId[];
}

// Groups whose courses count once finished but are never proposed as new courses.
export function isClosedGroup(trackId: TrackId, group: Group) {
  return group === "intermediateIntensive" && tracks[trackId].finishedIntensiveOnly === true;
}

// Every approved course that a new plan may include.
export function plannableCourseIds(trackId: TrackId) {
  return groupIds.filter((group) => !isClosedGroup(trackId, group)).flatMap((group) => trackCourseIds(trackId, group));
}

export function trackStyle(trackId: TrackId) {
  return { "--line": tracks[trackId].color, "--on-line": "#ffffff" } as Record<string, string>;
}
