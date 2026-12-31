# CLAUDE.md — snatty-app 프로젝트 규칙

> 이 파일은 Claude Code가 이 레포에서 작업할 때 항상 따르는 규칙입니다.

---

## 1. 프로젝트 개요

- **제품 기준 문서:** [1차 론칭 PRD](https://claude.ai/artifact/SWYoPCtjdhG6NjKsN2rAou)가 제품 범위와 요구사항의 유일한 기준이다(2026-12-31 결정). PRD에 없는 기능은 만들지 않고, 범위를 바꾸려면 PRD를 먼저 고친다. 와이어프레임·이슈·PR에는 PRD 번호(R1~R9)를 적는다. 이 파일이나 `docs/`의 제품 범위가 PRD와 다르면 PRD를 따르고, 다른 점을 Lucy님에게 알린다
- **앱명:** snatty-app (마이크로 저널링 앱)
- **플랫폼:** Next.js 16 (웹) + Fastify API 서버 (`server/`) + iOS·Android 앱 (`native/`, 1차 론칭 포함 — 미착수)
- **주요 기술:** Next.js 16 App Router, React 19, Tailwind CSS 4, TypeScript 5 strict, Prisma 6, Fastify 5, Framer Motion 12
- **1차 론칭 범위(2026-10-22 결정):** "지금 이 순간을 기록하는 것"만. 할 일·마감일·리마인더 등은 후순위 — 백업 태그 `backup/todo-reminder-2026-10-22`, 안내 `docs/deferred-todo-reminder.md`. 서버 리마인더·푸시 토큰 API는 유지(기능으로 추가 예정). 리스트·달력 보기 탭은 살리는 방향. **감정 기록은 1차 론칭에는 숨기고(1순위 아님, 2026-11-11 결정) 구현만 해 둠** — 얼굴·눈·눈썹·코·입 부품을 조합해 감정 얼굴과 한글 키워드를 만들고(`src/app/lib/emotionFace.ts`), 쓰기 화면의 감정 영역·팝업은 `NEXT_PUBLIC_FEATURE_EMOTION=true`로 켠다(`src/app/lib/featureFlags.ts`, 기본 꺼짐; 오픈 후 바로 켤 수 있게 준비). 나머지 후순위 기능은 시안 없이 되살리거나 새로 설계하지 말 것
- **베이스 해상도:** 모바일 우선 — 390px 기준, 744px 태블릿 대응

---

## 2. 코드 작성 규칙

### 2-1. 디자인 토큰 (최우선)

- 색상, 간격, 폰트, 반경은 **항상 CSS 변수(디자인 토큰)로** 사용한다.
- 사용 우선순위: `CSS 변수(디자인 토큰)` → `Tailwind 유틸리티 클래스` → `하드코딩 hex` (마지막 수단, 반드시 주석 추가)
- Tailwind에서 CSS 변수 사용 시 `bg-[color:var(--token)]` 형식 사용 (타입 힌트 포함)
- **토큰 이름 규칙(2026-11-05):** Figma 변수 이름의 `/`는 카멜케이스로만 바꿔서 CSS 변수명으로 쓴다 (`Color/button container/primary/default` → `--colorButtonContainerPrimaryDefault`, `Grid/padding/S` → `--gridPaddingS`). 하이픈(`-`)으로 이은 토큰 이름은 쓰지 않는다. (`globals.css`의 Tailwind 테마 변수 `--color-background`, `--font-sans` 등은 Figma 토큰이 아니라 Tailwind 규칙이라 예외)
- **토큰의 기준은 Figma 변수(2026-11-05):** 토큰 CSS(`design-tokens/*.css`)는 Figma의 `global`·`semantic`·`typography` 변수에서만 만든다. 코드에서 Figma에 없는 토큰 이름을 만들어 쓰지 않는다. 새 토큰이 필요하면 **Figma에 변수를 먼저 추가**(사용자 확인 후)한 뒤 `npm run tokens:figma:sync`(또는 Claude에게 동기화 요청)로 CSS를 갱신한다. 정의되지 않은 토큰 사용은 `npm run tokens:check`로 점검한다.
- **예외 — 행간·자간(2026-12-15 결정):** Figma 변수는 행간·자간에 %를 지원하지 않으므로, 이 두 값만 Figma **텍스트 스타일**의 %에서 만든다. 행간 %는 단위 없는 배수(`--typographyLineHeightBodyM: 1.6`), 자간 %는 em(`--typographyLetterSpacingBodyM: 0em`)으로 생성된다(`scripts/figma/textStyleTokens.mjs`). 코드에서는 `leading-[var(--typographyLineHeightLabelM,1.2)]`처럼 크기 토큰과 같은 스타일 이름의 토큰을 쓴다. 네이티브(React Native)는 행간·자간을 pt로만 받으므로 `글자 크기 × 배수`로 계산해 쓴다

```tsx
// Good
className="bg-[color:var(--colorButtonContainerPrimaryDefault,#046253)]"
className="text-[length:var(--typographyFontSizeLabelM,16px)]"
className="px-[var(--gridPaddingS,8px)]"

// Bad
className="bg-[#046253]"
style={{ color: '#046253' }}
```

- 토큰이 없는 값은 임시로 하드코딩하되 `// TODO: 디자인 토큰으로 교체` 주석 필수

### 2-2. 컴포넌트

- 파일 1개 = 컴포넌트 1개 (서브모듈 분리 금지)
- Props는 명시적으로 타입 정의 (`interface ButtonProps { ... }`)
- 조건부 클래스: `clsx` + `tailwind-merge` 조합 사용
- 3rd-party UI 라이브러리 (shadcn, MUI 등) 도입 금지 — 커스텀 컴포넌트 시스템 유지
- 애니메이션: CSS transition 우선 → 복잡한 인터랙션만 Framer Motion 사용

### 2-3. 상태 관리

- React hooks만 사용 (useState, useCallback, useEffect, useMemo)
- 전역 상태 라이브러리(Redux, Zustand 등) 신규 도입 금지
- 로컬 영속성: `localStorage` → key: `snatty-records-v1`
- 컴포넌트는 controlled 패턴 유지 (부모가 상태 소유)

### 2-4. 타입 안전성

- TypeScript strict 모드 — `any` 사용 금지
- 공유 타입은 `src/types/journal.ts`에 정의
- API 요청/응답은 Zod 스키마로 런타임 검증 (서버 측)
- 클라이언트에서 외부 데이터(localStorage, API 응답) 사용 시 타입 assertion 금지, 반드시 검증

### 2-5. 스타일링

- Tailwind CSS 4 사용 — PostCSS 방식 (`@import "tailwindcss"`)
- `globals.css`에서 직접 CSS 작성 최소화; 토큰 import 및 Tailwind layer 정의만
- inline style은 CSS 변수 동적 값(JS로 계산된 px 등)에만 허용

---

## 3. 아키텍처 규칙

### 3-1. 디렉토리 구조

```
src/app/
├── page.tsx              # 홈: 모아보기 가로 타임라인 (맨 끝 "새 기록" 카드/FAB → /write)
├── write/page.tsx        # 기록하기: 쓰기 전용 전체 화면 (취소/완료)
├── my/page.tsx           # 마이페이지
├── playground/page.tsx   # 컴포넌트 갤러리 (제품 화면 아님)
├── api/                  # Next.js Route Handlers (BFF)
├── components/           # 재사용 UI 컴포넌트
├── lib/                  # 비즈니스 로직, 스토어, API 클라이언트
├── design-tokens/        # 생성된 CSS 변수 파일들 (수동 수정 금지)
└── globals.css
```

- `design-tokens/` 내 CSS 파일은 **직접 수정 금지** — `npm run tokens:figma:*` 스크립트로만 재생성
- `lib/`에는 UI 코드 혼입 금지

### 3-2. API 레이어

- 프론트엔드 → 서버 통신: `src/app/lib/snattyApi.ts` 클라이언트 경유
- API URL 미설정 시 네트워크 요청 자동 스킵 (로컬 저장은 항상 동작)
- 네트워크 실패는 UX를 깨지 않아야 함 — graceful degradation 필수
- 서버 API 경로: `/v1/*` (versioning 유지)

### 3-3. 서버 (`server/`)

- Fastify 5 + Prisma 6 + Zod
- 현재 인증: `X-Dev-Email` 헤더 (개발 전용) — **프로덕션 배포 전 반드시 JWT로 교체**
- DB 스키마 변경: `server/prisma/schema.prisma` → `prisma migrate dev`
- `JournalEntry.body`는 사용자가 저장 후에도 수정할 수 있다 (2026-10-29 결정, 이전 append-only 정책 폐기). 서버에 수정 API를 만들 때 `server/src/prismaGuards.ts`의 body 수정 차단 가드를 함께 교체한다(서버 변경이라 PR). 수정 전 내용은 보관하지 않고 덮어쓴다(수정 이력 테이블 없음)
- AI 처리 결과는 `AiArtifact`에 분리 저장 (원본 데이터 오염 금지)

---

## 4. 현재 미완성 영역 (Red UI)

아래 컴포넌트들은 `bg-red-200` 플레이스홀더로 표시된 미구현 영역입니다.
해당 영역을 수정할 때 반드시 확인하고 실제 컴포넌트로 교체하세요.

> 기록하기(쓰기)·모아보기(가로 타임라인)는 2026-10-22 Figma 시안(`모아보기_타임라인_가로`)대로 교체 완료 —
> 가짜 상태바/툴바/iOS 키보드 목업과 `FeedNewRecordCta` placeholder는 제거됐습니다.
> 아직 시안이 없어 구현하지 않은 부분: "N번째 기록" 문구, 할 일·마감일 입력. 리스트·달력 보기는 와이어프레임(Snatty_design `1864:3077`) 기준으로 구현했고 디자인 확정 후 다시 맞춘다.

| 화면 | 위치 | 교체 대상 컴포넌트명 |
|------|------|---------------------|
| 마이 | `src/app/my/page.tsx` 프로필 영역 | `MyProfileCard` |
| 마이 | 설정 섹션들 | `SettingsSection` |

---

## 5. 위험 요소 및 금지 사항

### 5-1. 보안 (Critical)

- **`X-Dev-Email` 헤더 인증을 프로덕션에 절대 사용하지 말 것** — JWT 교체 전까지 서버는 개발 전용
- API 키(`OPENWEATHERMAP_API_KEY`, `KAKAO_REST_API_KEY`)는 `.env.local`에만 저장, 절대 커밋 금지
- `NEXT_PUBLIC_` 환경변수에 시크릿 값 저장 금지 (브라우저에 노출됨)
- **API 키, 비밀번호, 토큰, DB 접속 정보 등 시크릿은 코드·로그·문서·커밋 메시지 어디에도 적지 않는다.** 코드 작성, 수정, 디버깅 중에도 마찬가지이며 값은 환경변수로만 읽는다. 터미널에 값이 필요하면 사용자가 직접 입력하게 안내한다
- **`.env*` 같은 민감한 설정 파일은 `.gitignore`에 포함돼 있어야 하고(예시 파일 `.env.example`만 예외), Git에 추적되지 않는지 확인한다.** 새 설정 파일·캐시를 만들 때도 시크릿이 들어갈 수 있으면 먼저 `.gitignore`에 추가한다. 이 저장소는 공개 상태다
- **비밀번호는 Argon2/bcrypt 해시로만 저장 — 평문 저장 코드 절대 금지.** `AUTH`(JWT) 구현 시 최우선 준수 사항
- **`JWT_SECRET`은 서버 `.env`에만 저장, `NEXT_PUBLIC_` 접두사 절대 금지** — 클라이언트에 노출되면 토큰 위조 가능

### 5-2. 데이터 무결성

- `JournalEntry.body`는 사용자가 수정할 수 있다 (2026-10-29). 수정 전 내용은 보관하지 않고 덮어쓰며, 기록 카드에 "수정됨"을 표시한다(2026-10-29 결정, 표시 디자인은 시안 대기). 두 기기에서 같은 기록을 수정하면 마지막에 수정한 내용을 남긴다(2026-12-31 결정). 삭제는 소프트 삭제 유지
- localStorage 키 `snatty-records-v1` 스키마 변경 시 마이그레이션 로직 필수
- Prisma 마이그레이션은 `migrate dev` → `migrate deploy` 절차 준수

### 5-3. 디자인 토큰

- `src/app/design-tokens/*.css` 파일 수동 편집 금지
- Figma에서 토큰 변경 시 `npm run tokens:figma:export && npm run tokens:figma:build` 재실행

### 5-4. 코드 품질

- `console.log` 디버그 코드 커밋 금지 (`console.warn`/`console.error`는 의도적 에러 로깅만)
- 하드코딩 색상값은 주석 없이 커밋 금지
- `any` 타입 사용 금지

---

## 6. 작업 우선순위 (현재 백로그 기준)

다음 우선순위에 따라 작업을 진행합니다.

1. **Red UI 컴포넌트 교체** — `MyProfileCard`, `SettingsSection` 구현
2. **접근성(a11y)** — 편집 오버레이 포커스 트랩, ARIA 레이블, Lighthouse 통과
3. **예외/빈 상태 UX** — 네트워크 실패 토스트, 빈 피드 화면, 저장 중 중복 클릭 방지
4. **인증** — JWT 기반 인증으로 교체 (서버)
5. **AI 파이프라인** — `enqueueAiJob` 구현, LLM 연동
6. **푸시 알림** — 네이티브 디바이스 토큰 등록, APNs/FCM 연동
7. **테스트** — 유틸 유닛 테스트, 컴포넌트 스냅샷, API 통합 테스트

---

## 7. 개발 환경 및 명령어

```bash
# 프론트엔드
npm run dev          # Next.js 개발 서버 (포트 3000)
npm run build        # 프로덕션 빌드
npm run storybook    # 컴포넌트 갤러리 (포트 6006)

# 디자인 토큰 재생성
npm run tokens:figma:export     # Figma에서 JSON 다운로드
npm run tokens:figma:build      # JSON → CSS 변수 생성
npm run tokens:figma:domains    # 색상·타이포그래피 서브셋 생성

# 보안 점검
npm run hooks:install   # 커밋 전 시크릿·금지 파일 검사 훅 켜기 (클론마다 한 번)
npm run security:check  # 추적 중인 모든 파일 점검 (CI에서도 실행)

# 서버 (server/ 디렉토리)
npm run dev          # Fastify 서버 (포트 4000)
npx prisma migrate dev   # DB 마이그레이션
npx prisma studio        # DB 관리 UI
```

---

## 8. 환경변수 체크리스트

| 변수 | 위치 | 필수 여부 | 용도 |
|------|------|-----------|------|
| `NEXT_PUBLIC_SNATTY_API_URL` | `.env.local` | 선택 | API 서버 주소 (없으면 로컬 전용) |
| `NEXT_PUBLIC_DEV_EMAIL` | `.env.local` | 개발 선택 | 개발용 이메일 인증 |
| `NEXT_PUBLIC_FEATURE_EMOTION` | `.env.local` | 선택 | `true`면 기록하기 감정 선택 노출(기본 꺼짐, 바꾼 뒤 재빌드) |
| `OPENWEATHERMAP_API_KEY` | `.env.local` | 날씨 기능 필수 | OWM API 키 |
| `KAKAO_REST_API_KEY` | `.env.local` | 선택 | 역지오코딩(시·구·동 단위 한글 지역명) |
| `DATABASE_URL` | `server/.env` | 서버 필수 | PostgreSQL 연결 문자열 |
| `JWT_SECRET` | `server/.env` | 서버 필수 | 액세스 토큰 서명 키 (미설정 시 서버 기동 실패) |
| `GOOGLE_CLIENT_ID` | `server/.env` | 소셜 로그인 선택 | `POST /v1/auth/social`의 Google identityToken aud 검증 |
| `APPLE_CLIENT_ID` | `server/.env` | 소셜 로그인 선택 | `POST /v1/auth/social`의 Apple identityToken aud 검증 |
| `NEXT_PUBLIC_SENTRY_DSN` | `.env.local` | 선택 | 프론트엔드 에러 추적(Sentry), 미설정 시 no-op |
| `SENTRY_DSN` | `server/.env` | 선택 | 서버 에러 추적(Sentry), 미설정 시 no-op |
| `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN` | `.env.local` | 선택 | 빌드 시 소스맵 업로드용, 없어도 빌드 성공 |

---

## 9. Storybook & Playground

- `src/app/playground/page.tsx` — 제품 화면이 아닌 컴포넌트 갤러리, 라우팅 대상에서 제외 고려
- 신규 컴포넌트 추가 시 Storybook story(`src/stories/`) 함께 작성 권장
- Storybook autodocs: `tags: ["autodocs"]` 포함 시 자동 문서 생성

---

## 10. 커밋 컨벤션

저장소가 공개 상태이므로 커밋 메시지는 **한 줄 요약**으로만 쓴다.

- 구체적인 디버깅 과정, 내부 구현 세부사항, 개인 메모, 작업 로그, 내부 정책 논의를 적지 않는다 (본문 줄·목록 없이 제목만 쓰는 것이 기본)
- 시크릿, 내부 URL, 파일 경로·변수 이름 등 불필요하게 구체적인 값을 적지 않는다
- 예시
  - `feat: 사용자 인증 토큰 파이프라인 연동`
  - `fix: 토큰 갱신 시 발생하는 예외 처리 수정`
  - `chore: 빌드 설정 및 의존성 정리`

```
feat: 새 기능
fix: 버그 수정
design: UI/스타일 변경 (기능 변경 없음)
tokens: 디자인 토큰 업데이트
refactor: 리팩토링
docs: 문서만 변경
chore: 빌드/설정 변경
```

---

## 11. 에이전트 팀 (`.claude/agents/`)

역할별 에이전트 8명이 `.claude/agents/`에 정의돼 있다. 작성과 검토를 분리하기 위해 아래처럼 위임한다.

| 에이전트 | 역할 | 구분 |
|------|------|------|
| `choi-yiyun` | 총괄 (상태 파악, 다음 할 일 제안) | 읽기 전용 |
| `han-saegim` | 체크리스트 관리 | 승인 후 체크리스트만 수정 |
| `yun-goun` | UX/UI 설계 (현재 와이어프레임 단계) | 작성 (Figma) |
| `kim-jaeyun` | 개발 | 작성 (코드, PR) |
| `shin-sanghun` | 품질 검사 · PR 판정 | 검토 (편집 도구 없음) |
| `kang-jikim` | 보안 검사 · PR 판정 | 검토 (편집 도구 없음) |
| `jung-bareum` | 정책·스토어 확인 | 읽기 전용 |
| `bae-jiwoo` | 출시 준비 | 작성 (빌드 설정, PR) |

- **코드 작성:** 승인된 계획(G1)의 코드 작업은 `kim-jaeyun`, 빌드 설정은 `bae-jiwoo`, 화면 설계는 `yun-goun`에게 맡긴다.
- **PR 판정:** PR이 올라오거나 검토 상태가 되면 `shin-sanghun`과 `kang-jikim`을 **새로** 호출하고 PR 번호만 전달한다. 작성한 에이전트가 판정하지 않는다. 두 판정이 모두 "머지 가능"일 때만 Lucy님이 머지한다.
- **결정 전달:** 에이전트는 `CLAUDE.md`와 호출할 때 쓴 메시지를 받는다. 프로젝트 지침·메모리·대화 내용은 전달이 보장되지 않는다. 호출할 때 작업에 필요한 결정 사항과 문서 링크를 함께 전달한다. PR 판정은 예외로 PR 번호만 전달하며, 작성 과정이나 작성자의 설명을 전달하지 않는다.
- **판정 시점:** CI가 모두 끝난 뒤 검토 담당을 호출한다.
- **재판정:** `머지 불가`면 작성 담당이 같은 PR에서 수정하고, 메인 세션이 검토 담당을 다시 새로 호출한다. 판정 뒤에 커밋이 추가되면 이전 판정은 무효다.
- **체크리스트 반영:** 승인된 수정은 `han-saegim`이 하고, 커밋과 PR 생성은 메인 세션이 한다.
- **협의:** 다른 에이전트를 부를 수 있는 것은 작성 담당(`kim-jaeyun`, `bae-jiwoo`, `yun-goun`)뿐이다. 검토 담당은 질문에 답만 한다. 협의는 PR 판정을 대신하지 않으며, 협의 내역은 보고에 남긴다.
- **큰 결정:** 범위·정책·디자인 확정·머지·배포·스토어 제출은 에이전트가 정하지 않고 Lucy님께 올린다(G1~G6).
- 참고: [Claude Code 서브에이전트 공식 문서](https://code.claude.com/docs/en/sub-agents)
