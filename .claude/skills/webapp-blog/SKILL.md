---
name: webapp-blog
description: Use when the user asks to add, plan, build, review, or embed a new mini web app on this blog (my-blog repo) — runs the full Plan → Build → Review → Embed subagent workflow, enforcing the project's folder structure, subagent isolation rules, and web-app conventions.
---

# webapp-blog

이 저장소(my-blog)는 마크다운 기반 블로그 + 미니 웹앱 포트폴리오다. HTML/CSS/JS만 사용하며, 새 웹앱을 추가할 때는 아래 4단계 사이클을 **반드시 순서대로** 따른다.

## 0. 프로젝트 구조 (알고 있어야 할 사실)

- `build.js` — 커스텀 정적 사이트 빌더. `posts/`(마크다운) → `templates/`(플레이스홀더 치환) → `dist/`(빌드 결과물). `dist/`는 gitignore 대상이며 매번 완전히 재생성된다. **`dist/`를 직접 수정하지 말 것** — 항상 소스(`templates/`, `static/`, `apps/`)를 고친다.
- `build.js`는 이미 `apps/` → `dist/apps/`로 복사하는 로직을 갖고 있다 (`.md` 파일은 필터링해서 제외). 새 앱을 추가해도 **build.js를 다시 고칠 필요 없음** — 이미 범용으로 동작한다.
- `.github/workflows/deploy.yml` — main 브랜치 push 시 `node build.js` 실행 후 `dist/`를 GitHub Pages에 배포.
- `templates/index.html` — 블로그 홈페이지 소스. `.apps-list` 섹션(`<ul>`) 안에 앱마다 `<li class="app-item">` 항목이 있다.
- `static/css/style.css` — 블로그 전역 CSS. `.apps-list`/`.app-item` 스타일과 다크모드용 CSS 커스텀 프로퍼티(`:root`, `[data-theme="dark"]`, `@media (prefers-color-scheme: dark)` 가드)가 정의돼 있다. **모든 웹앱은 이 CSS 변수를 참조해서 팔레트를 맞춘다** (아래 웹앱 규칙 참고).
- `apps/{앱이름}/` — 각 웹앱이 자체 완결로 들어가는 폴더. 기존 예시: `apps/2048/`, `apps/pixel-art/`. 새 앱을 만들 때 이 폴더들을 구조적 참고 예시로 사용한다.
- `.claude/tasks/{앱이름}-plan.md`, `-build.md`, `-review.md` — 각 서브에이전트에게 넘기는 전용 지침 파일. 앱마다 새로 작성한다 (아래 1~4단계에 각 파일에 무엇을 적는지 설명).

## 1. Plan 단계

1. `Agent` 툴로 서브에이전트를 하나 띄운다 (`subagent_type: general-purpose` 권장, 필요시 model override).
2. 먼저 `.claude/tasks/{앱이름}-plan.md` 지침 파일을 작성해서 서브에이전트에게 전달한다. 지침 파일에는 다음을 포함한다:
   - 역할: "너는 {앱이름} 웹앱의 설계를 담당하는 Plan 서브에이전트다. 구현은 하지 마라."
   - 사용자가 요청한 앱의 요구사항 원문 그대로.
   - 파일 구조 제안 요청 (`apps/{앱이름}/index.html`, `style.css`, `main.js` 등, spec.md 자체는 제외).
   - 참고할 기존 앱 (`apps/2048/`, `apps/pixel-art/`) 경로와 "이미 확립된 패턴을 재사용하라"는 지시: theme-toggle.js 그대로 복사, `localStorage['theme']` 키 공유, `min(92vw, 320px)` 류의 모바일 스케일링, `getBoundingClientRect()` 기반 좌표 계산 등 상호작용이 필요한 앱이면 명시.
   - **웹앱 규칙 준수 요구** (아래 2절 전체를 지침 파일에 그대로 포함시킬 것 — 특히 색상 팔레트 CSS 변수 참조와 사용법 안내 문구는 절대 누락되지 않도록 spec.md에 구체적인 섹션으로 명시하게 한다).
   - Embed 단계에서 쓸 `templates/index.html`용 `<li class="app-item">` 마크업 초안과, `static/css/style.css` 변경이 필요하면 그 초안도 spec.md에 포함하도록 요청 (실제 파일 수정은 Plan 단계에서 하지 않음, 문서만).
   - 산출물: `apps/{앱이름}/spec.md` 하나만 작성. 그 외 파일은 만들지 않는다.
3. 서브에이전트가 완료되면 `apps/{앱이름}/spec.md`를 직접 읽고 요약해서 **사용자에게 승인을 요청한다.** 승인 없이는 Build 단계로 넘어가지 않는다.

## 2. Build 단계 (승인 후에만 시작)

1. `.claude/tasks/{앱이름}-build.md` 지침 파일을 작성한다. 내용:
   - 역할: "승인된 spec.md를 구현하는 Build 서브에이전트다."
   - 먼저 읽을 파일: `apps/{앱이름}/spec.md`. spec의 핵심 설계 결정은 임의로 바꾸지 말 것.
   - 참고할 기존 구현 경로 (`apps/2048/` 또는 `apps/pixel-art/`) — theme-toggle.js는 그대로 복사해서 재사용.
   - **작업 범위 제한 (매우 중요, 그대로 포함)**: 오직 `apps/{앱이름}/` 폴더 안 파일만 생성/수정. `templates/`, `static/`, `build.js`, `posts/`, `.github/`, `CLAUDE.md`, `package.json`, 다른 앱 폴더는 전부 금지(읽기만 가능). git 커밋 금지. 외부 CDN/라이브러리 최소화(스펙에서 허용한 경우만).
   - 웹앱 규칙 재확인: 블로그 CSS 변수 참조, 사용법 안내 문구 포함, 모바일 대응.
   - 완료 후 보고 요청: 만든 파일 목록, spec.md와 다르게 판단한 부분. 브라우저 테스트나 리뷰는 하지 않음 (다음 단계 몫).
2. Build 서브에이전트를 새로 띄워 이 지침 파일을 전달한다.

## 3. Review 단계 (Build와 반드시 분리된 별도 서브에이전트)

1. `.claude/tasks/{앱이름}-review.md` 지침 파일을 작성한다. 내용:
   - 역할: "Build 단계 결과물을 검증하는 독립 리뷰어. 구현하지 않았으므로 선입견 없이 검사하라."
   - 대상: 승인된 `apps/{앱이름}/spec.md`, 구현물 전체.
   - 작업 범위: `apps/{앱이름}/` 밖은 건드리지 않음. 문제 발견 시 Build에게 되돌리지 말고 직접 수정.
   - 1단계 정적 코드 리뷰: spec.md 핵심 설계 구현 여부, 명백한 버그, 외부 의존성 여부, 상대경로 사용 여부, **CSS 변수 참조 여부(색상 팔레트 규칙)**, **사용법 안내 문구 존재 여부**.
   - 2단계 브라우저 실동작 검증 (필수): `mcp__claude-in-chrome__*` 사용. 아직 로드 안 됐으면 ToolSearch로 로드. `file://` URL은 거부될 수 있으니 로컬 임시 HTTP 서버(`python -m http.server <port>`)를 리포 루트에서 띄우고, 검증 끝나면 반드시 프로세스 종료(`taskkill //F //IM python.exe` on Windows/Git-Bash). 앱 특성에 맞는 체크리스트를 spec.md 10절 기준으로 구성 (클릭/드래그/터치 상호작용, 다크모드 토글 및 `localStorage['theme']` 공유, 콘솔 에러 없음, 좁은 화면 대응, 저장/다운로드 기능이 있다면 실제 파일 디코딩까지 검증).
   - 3단계: 발견한 문제는 직접 수정 후 재검증.
   - 4단계: `apps/{앱이름}/review.md` 작성 (체크리스트, 발견/수정 내역, 최종 결론: 배포 가능 여부).
2. Review 서브에이전트를 새로 띄워 지침 파일을 전달한다.
3. `review.md`를 읽고 배포 가능 여부를 확인한다. 문제가 남아있으면 해결될 때까지 반복한다.

## 4. Embed 단계 (내가 직접 수행, 서브에이전트 아님)

1. `templates/index.html`의 `.apps-list` `<ul>` 안에 `<li class="app-item">` 항목을 추가한다 (기존 2048/pixel-art 항목 뒤에 이어붙임):
   ```html
   <li class="app-item">
     <a href="apps/{앱이름}/index.html">{표시 이름}</a>
     <p>{한 줄 설명}</p>
   </li>
   ```
2. 필요하면 `static/css/style.css`에 `.apps-list`/`.app-item` 스타일을 추가하지만, 이미 정의돼 있으므로 보통 수정 불필요.
3. `npm run build`로 빌드 확인 → `dist/apps/{앱이름}/`에 결과물이 정상 복사됐는지 확인 (`.md` 파일 제외 여부 포함).
4. 로컬 임시 HTTP 서버로 `dist/` 또는 리포 루트를 띄워 홈페이지에서 카드가 보이고 링크가 정상 동작하는지 브라우저로 직접 확인한 뒤 서버 프로세스를 종료한다.
5. 관련 파일만 골라서 git add (절대 `git add -A` 금지) 후 커밋. **push는 사용자가 명시적으로 "푸시해줘"라고 할 때만 한다.**

## 서브에이전트 공통 규칙

- Plan/Build/Review는 각각 독립된 서브에이전트다. 특히 **Build와 Review는 반드시 분리** — 같은 에이전트가 구현과 검증을 겸하지 않는다.
- 서브에이전트에게 넘길 때는 반드시 전용 지침 파일(`.claude/tasks/{앱이름}-{단계}.md`)을 먼저 작성해서 전달한다. 구두 지시만으로 넘기지 않는다.
- 서브에이전트는 지침 파일에 명시된 범위 밖의 파일을 건드리지 않는다 (특히 Build/Review는 `apps/{앱이름}/` 밖 금지).
- 승인 없이 구현(Build)을 시작하지 않는다. spec.md 작성 후 반드시 사용자 승인을 받는다.
- 막히면 (모호한 요구사항, 승인 대기, 충돌하는 지시 등) 사용자에게 알리고 기다린다.

## 웹앱 규칙

- 모든 웹앱은 `/apps/{앱이름}/` 폴더 안에 자체 완결된다 (다른 앱이나 블로그 파일에 의존하지 않음, `theme-toggle.js`처럼 공유 로직도 파일 자체를 복사해 넣는다).
- 외부 라이브러리 사용을 최소화한다. CDN은 허용한다.
- 모바일에서도 사용할 수 있어야 한다 (터치 이벤트, 반응형 레이아웃, 최소 40px 터치 타깃 등).
- **모든 웹앱은 블로그의 색상 팔레트를 따른다. `static/css/style.css`의 CSS 커스텀 프로퍼티(변수)를 참조할 것** — 앱 자체 CSS에서 하드코딩된 색상 대신 블로그와 동일한 변수명(또는 앱 폴더 내에서 동일 값으로 재선언한 변수)을 사용해 라이트/다크 테마가 블로그와 일관되게 유지되도록 한다. 단, 앱의 핵심 기능상 고정 팔레트가 필요한 경우(예: 픽셀 아트 에디터의 그리기용 16색)는 예외로 두되 UI 크롬(배경, 테두리, 버튼 등)은 블로그 변수를 따른다.
- **웹앱에 사용법 안내 문구를 반드시 포함한다** — 화면 안에 "이렇게 사용하세요" 류의 짧은 안내(조작 방법, 버튼 설명 등)를 눈에 띄게 배치한다. 별도 문서가 아니라 앱 UI 자체에 포함시킨다.

## 알려진 패턴 (재사용 가능)

- 다크모드: `theme-toggle.js`를 앱 폴더에 그대로 복사, `localStorage['theme']` 키를 블로그/다른 앱과 공유, `<head>`에 anti-FOUC 인라인 스크립트로 첫 렌더 전에 `data-theme` 설정.
- 모바일 대응: 캔버스/그리드 기반 앱은 `width: min(92vw, 320px)` 류의 CSS 크기 제한 + `getBoundingClientRect()` 기준 좌표 계산으로 스케일 축소 시에도 정확한 좌표 매핑.
- 포인터 입력: 마우스+터치 통합은 `pointerdown/move/up/cancel` + `setPointerCapture`, 스크롤 충돌 방지는 `touch-action: none`.
- 검증 환경: `file://`는 브라우저 자동화 도구가 거부하므로 `python -m http.server <port>`로 임시 서버를 띄워 검증 후 반드시 종료.
