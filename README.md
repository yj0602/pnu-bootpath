# PNU BootPath

부산대학교 AI 부트캠프 참여학생을 위한 이수 진단 프로토타입입니다. 첫 구현은 정보컴퓨터공학부 컴퓨터공학전공의 **2026학년도 클라우드 AI 중급형 이수 조건 1**을 다룹니다.

## 실행

Node.js 22.12 이상과 pnpm 10.33.0을 사용합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

브라우저에서 `http://localhost:3000`을 열고 예시 기록 또는 내 기록으로 진단을 시작하세요. 내 기록은 진단 요청이 성공하면 같은 브라우저에 저장됩니다. 예시 기록은 내 기록과 분리됩니다.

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
