// Course types follow pages 7 and 14 of the official 2026 briefing PDF.
export const glossary = {
  stage: { name: "단계", text: "초급형은 초급 과목, 중급형은 중급 과목으로 이수합니다. 고급형은 초급 과목부터 상위 과목까지 함께 이수합니다." },
  model: { name: "이수 모델", text: "단계마다 정해진 과목 조합입니다. 같은 단계의 모델 중 하나만 채우면 이수 요건을 충족합니다." },
  course: { name: "교과형", text: "정규학기 전공 수업으로 이수하는 과목입니다. 1과목을 3학점, 45시수로 봅니다. AI 스프린트 PBL은 계절학기에 운영했지만 교과형으로 인정됩니다." },
  intensive: { name: "몰입형", text: "계절학기에 집중해서 듣는 기업 참여 실습·프로젝트 과정입니다. 1과목은 3학점, 135시수이며 신청 후 선발됩니다." },
  pbl: { name: "PBL", text: "프로젝트를 수행하며 배우는 수업입니다. 교과형 PBL은 정규 과목 안에서, 몰입형 PBL은 계절학기 집중 과정으로 진행합니다." },
} as const;

export type GlossaryId = keyof typeof glossary;
