# PNU BootPath

부산대학교 AI 부트캠프 참여학생을 위한 이수 진단·로드맵 프로토타입입니다. **2026학년도 기준 7개 트랙의 초급형·중급형·고급형**을 진단하고 계획합니다. 융합 AI는 고급 과목이 없어 중급형까지 다룹니다. 전공·산업 트랙에서는 이수한 딥러닝 PBL을 중급 몰입형으로 인정하되 새 계획에는 넣지 않습니다. 이수 규칙과 과목은 아래 [자료 출처](#자료-출처)를 대조해 정했습니다.

[공개 프로토타입](https://pnu-bootpath.vercel.app)

## 사용 기술

| 구분 | 사용 기술 | 라이선스 |
| --- | --- | --- |
| 화면과 서버 | Next.js 16, React 19, Tailwind CSS 4 | MIT |
| 언어 | TypeScript 5 | Apache-2.0 |
| 입력 검사 | Zod 4 | MIT |
| 글꼴 | Pretendard | SIL OFL 1.1 |
| 시험 | Vitest, ESLint | MIT |
| 브라우저 시험 | Playwright | Apache-2.0 |
| AI | Google Gemini API | Google 이용약관 적용 |
| 배포 | Vercel | Vercel 이용약관 적용 |

## 실행

Node.js 22.12 이상과 pnpm 10.33.0을 사용합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

브라우저에서 `http://localhost:3000`을 열고 예시 기록 또는 내 기록으로 진단을 시작하세요. 과목 상태를 고르면 결과가 바로 바뀌고, 내 기록은 같은 브라우저에 저장됩니다. 예시 기록은 내 기록과 분리됩니다.

진단 결과에서 **로드맵 만들기**를 누르면 이수 기록을 바탕으로 학기별 수강 계획을 만들 수 있습니다. 한 학기만 보려면 시작 학기와 목표 학기를 같게 선택하세요. 학기당 추가 학점 한도와 수강 불가 시간을 넣어 비교할 수 있습니다. 현재 계획은 2026학년도 기준을 2027학년도에 적용해 본 조건부 결과입니다. 내 기록용 후보는 교육과정과 과거 모집 회차를 참고하며, 예시 모드의 과목 배치와 시간표는 시연용입니다.

로드맵의 과목 카드에서 **폐강되면?** 또는 **시간이 겹치면?**을 누르면 원래 계획 위에 우회 노선이 표시됩니다. 이수 예상 학기를 비교하고 **이 노선으로 변경**을 눌러야 적용됩니다. 적용한 가정은 각각 해제할 수 있습니다. **프로그램**에서 2026년 모집 5건을 보고 트랙별 진단을 바로 시작할 수 있습니다.

### 선택 설정 · 무료 Gemini 연결

로드맵의 "문장으로 조건 변경"과 이수 진단의 "AI로 결과 설명"에 Gemini를 사용합니다. 키가 없어도 조건을 직접 바꿔 로드맵을 만들 수 있고, 판정 근거와 출처도 그대로 표시됩니다. 연결하려면 청구 계정을 연결하지 않은 Free Tier 프로젝트에서 사용할 키와 구조화 출력 지원 모델을 준비하고, `.env.example`을 참고해 `.env.local`이나 배포 환경에 서버 변수 `GEMINI_API_KEY`, `GEMINI_MODEL`을 설정하세요. Gemini에는 학생이 쓴 문장, 과목명, 계획 기간과 학점 한도, 목표 트랙, 요건 충족 여부와 남은 과목, 공개 규정 요약만 보냅니다. 과목별 수강 상태와 학년도는 보내지 않습니다. 설정한 모델이 응답하지 않으면 `src/lib/gemini.ts`의 예비 모델을 사용합니다.

## 검증

```sh
pnpm test
pnpm lint
pnpm typecheck
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm evaluate
```

`pnpm evaluate`는 가상 학생 800명으로 재설계 결과를 채점하며 약 1분 걸립니다.

### 재설계 성능

가상 학생의 계획에서 과목을 하나씩 못 듣게 하고 8,576번 다시 계산한 뒤, 가능한 계획을 모두 나열하는 별도 채점기([evaluation/oracle.ts](evaluation/oracle.ts))로 확인했습니다. 놓친 대안, 규정 위반, 최소가 아닌 변경은 모두 0건입니다.

| 상황 | 대안을 찾음 | 나머지 과목을 모두 유지 | 처음부터 새로 짠 경우 |
| --- | ---: | ---: | ---: |
| 수강신청 전에 폐강을 안 경우 | 79.6% | 89.1% | 63.6% |
| 그 학기에 폐강을 안 경우 | 73.9% | 91.3% | 79.0% |
| 다른 일정과 시간이 겹친 경우 | 79.3% | 88.1% | 60.1% |

가상 학생 기준이며 실제 학생의 비율을 뜻하지 않습니다. 전체 결과는 [evaluation/results/replan.json](evaluation/results/replan.json)에 있습니다.

설치된 Chrome 또는 Edge로 테스트할 때는 환경변수 `PLAYWRIGHT_CHANNEL`에 `chrome` 또는 `msedge`를 지정할 수 있습니다.
이미 실행 중인 개발 서버에서 테스트하려면 `PLAYWRIGHT_BASE_URL`에 해당 서버의 주소를 지정합니다.

## 자료 출처

규칙과 과목 데이터는 `src/lib/completion-models.ts`와 `src/lib/curriculum.ts`에 있습니다. 2027학년도 개설과 규정은 확인되지 않아 조건부로 표시합니다.

- [2026학년도 트랙 이수 신청 안내](https://ie.pusan.ac.kr/bbs/ie/182/1490596/artclView.do)
- [AI융합교육원 부트캠프 교육과정](https://swedu.pusan.ac.kr/swedu/16181/subview.do)
- [부트캠프 트랙 이수 가이드](https://swcss.pusan.ac.kr/my-page/completion-planner)
- 2026학년도 교육과정표: [컴퓨터공학전공](https://ace.pusan.ac.kr/cse/14274/subview.do), [인공지능전공](https://ace.pusan.ac.kr/cse/14275/subview.do), [산업공학과](https://ie.pusan.ac.kr/ie/5843/subview.do)
