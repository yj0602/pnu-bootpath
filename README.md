# PNU BootPath

부산대학교 AI 부트캠프 참여학생을 위한 이수 진단·로드맵 프로토타입입니다. 정보컴퓨터공학부 컴퓨터공학전공의 **2026학년도 클라우드 AI 중급형 이수 조건 1**을 다룹니다.

## 실행

Node.js 22.12 이상과 pnpm 10.33.0을 사용합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

브라우저에서 `http://localhost:3000`을 열고 예시 기록 또는 내 기록으로 진단을 시작하세요. 내 기록은 진단 요청이 성공하면 같은 브라우저에 저장됩니다. 예시 기록은 내 기록과 분리됩니다.

진단 결과에서 **로드맵 만들기**를 누르면 이수 기록을 바탕으로 학기별 수강 계획을 만들 수 있습니다. 한 학기만 보려면 시작 학기와 목표 학기를 같게 선택하세요. 학기당 추가 학점 한도와 수강 불가 시간을 넣어 비교할 수 있습니다. 현재 계획은 2026학년도 기준을 2027학년도에 적용해 본 조건부 결과입니다. 내 기록용 후보는 교육과정과 과거 모집 회차를 참고하며, 예시 모드의 과목 배치와 시간표는 시연용입니다.

## 검증

```sh
pnpm test
pnpm lint
pnpm typecheck
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

설치된 Chrome 또는 Edge로 테스트할 때는 환경변수 `PLAYWRIGHT_CHANNEL`에 `chrome` 또는 `msedge`를 지정할 수 있습니다.
이미 실행 중인 개발 서버에서 테스트하려면 `PLAYWRIGHT_BASE_URL`에 해당 서버의 주소를 지정합니다.
