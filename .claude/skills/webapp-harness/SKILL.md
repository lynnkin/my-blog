---
name: webapp-harness
description: Reference for this repo's (my-blog) overall engineering harness — CLAUDE.md rules, tech stack, the Codex second-opinion review loop, and the permission/settings setup. Use when asked about project conventions, how the build/deploy pipeline works, how to run a Codex review pass, or what tool permissions are configured. For the step-by-step Plan→Build→Review→Embed workflow to add a new mini web app, use the `webapp-blog` skill instead.
---

# webapp-harness

이 문서는 my-blog 저장소의 엔지니어링 하네스 전체를 설명하는 참고 자료다. 새 웹앱을 추가하는 구체적 절차는 `webapp-blog` 스킬을 따로 참고한다 — 여기서는 그 절차가 의존하는 더 넓은 맥락(규칙 원문, 기술 스택, Codex 리뷰 루프, 권한 설정)을 다룬다.

## 1. CLAUDE.md 규칙 (원문)

이 저장소의 `CLAUDE.md`가 정의하는 규칙. **작업 전 항상 실제 `CLAUDE.md` 파일을 다시 읽어서 최신 상태인지 확인할 것** — 아래는 이 스킬을 작성한 시점의 스냅샷이다.

- **프로젝트 개요**: 마크다운 기반 블로그 + 미니 웹앱 포트폴리오. HTML/CSS/JS만 사용.
- **작업 사이클** (웹앱 주제 요청 시): Plan → Build → Review → Embed. 각 단계는 전용 서브에이전트 + 전용 지침 파일(`.claude/tasks/{앱이름}-{단계}.md`)로 진행하며, spec.md는 사용자 승인 후에만 Build로 넘어간다. 상세 절차는 `webapp-blog` 스킬 참고.
- **서브에이전트 규칙**: 지침 파일 필수 작성, Build/Review 서브에이전트 반드시 분리, 서브에이전트는 지침 파일에 명시된 범위만 수정.
- **웹앱 규칙**:
  - 모든 웹앱은 `/apps/{앱이름}/` 폴더 안에 자체 완결.
  - 외부 라이브러리 최소화 (CDN은 허용).
  - 모바일 대응 필수.
  - 블로그의 색상 팔레트를 따른다 — `static/css/style.css`의 CSS 커스텀 프로퍼티를 참조.
  - 웹앱 UI 안에 사용법 안내 문구를 반드시 포함.
- **일반 규칙**: 승인 없이 구현 시작 금지, 막히면 사용자에게 알린다.

## 2. 기술 스택

- **런타임**: Node.js (프레임워크 없음, `package.json`의 `dependencies`는 `marked`뿐).
- **정적 사이트 생성**: `build.js` (저장소 루트) — 커스텀 빌더, 별도 SSG 프레임워크 없음.
  - `posts/*.md` → `lib/frontmatter.js`로 frontmatter 파싱 → `marked`로 마크다운 → HTML 변환.
  - `templates/*.html` + `templates/partials/*.html` — `{{PLACEHOLDER}}` 문자열을 `lib/template.js`의 `renderTemplate()`로 치환하는 자체 템플릿 엔진(프레임워크 아님, 정규식 기반 치환).
  - `static/` — CSS/JS 등 정적 자산, `dist/`로 그대로 복사.
  - `apps/` — 미니 웹앱들, `dist/apps/`로 복사되되 `.md`(spec.md/review.md 등 기획 문서)는 필터링되어 제외됨.
  - `dist/` — 빌드 산출물. **gitignore 대상, 매번 완전히 재생성됨. 절대 직접 수정하지 말 것.**
  - 빌드 실행: `npm run build` (= `node build.js`).
  - HTML 텍스트 삽입 시 `escapeHtml()`을 통해 XSS/마크업 깨짐을 방지한다 (게시물 제목·설명·날짜 등 frontmatter 유래 텍스트에 적용됨. 마크다운 본문 자체는 의도적으로 raw HTML 허용).
  - 날짜 포맷팅은 `Intl.DateTimeFormat(..., { timeZone: 'UTC' })`로 고정 — 프론트매터 날짜가 `new Date('YYYY-MM-DD')`로 UTC 자정 해석되는 것과 일치시켜, 빌드 실행 지역(시간대)에 따라 게시일이 하루 밀리는 문제를 방지.
- **배포**: GitHub Actions (`.github/workflows/deploy.yml`) — `main` 브랜치 push 시 Node 20 환경에서 `npm install` → `node build.js` → `dist/`를 GitHub Pages artifact로 업로드/배포. 로컬에서 `dist/`를 커밋할 필요 없음(gitignore).
- **다크모드**: CSS 커스텀 프로퍼티 기반. `:root`(라이트값) + `[data-theme="dark"]` + `@media (prefers-color-scheme: dark)`(단, `:root:not([data-theme="light"])`로 가드). `<head>` 최상단에 anti-FOUC 인라인 스크립트로 첫 렌더 전에 `data-theme` 설정. `localStorage['theme']` 키를 블로그 본편과 모든 앱이 공유(각 앱은 `theme-toggle.js`를 자기 폴더에 복사해서 씀, 참조 아님). **`localStorage` 접근은 항상 `try/catch`로 감쌀 것** — 프라이버시 모드/스토리지 차단 환경에서 예외가 나면 특히 모듈 최상단에서 호출 시 스크립트 전체 초기화가 중단될 수 있다.
- **접근성**: 상호작용형 웹앱은 키보드로도 핵심 기능을 수행할 수 있어야 하며(예: 캔버스 기반 UI는 `tabindex` + 방향키 커서 이동 + Enter/Space 조작), 상태 변화(점수, 승패, 현재 위치 등)는 `aria-live` 영역으로 스크린리더에 전달되어야 한다.
- **브라우저 자동화 검증 환경**: `mcp__claude-in-chrome__*` 도구는 `file://` URL을 거부하므로, 로컬 임시 HTTP 서버(`python -m http.server <port>`)를 리포 루트 또는 `dist/`에서 띄워 검증하고 끝나면 반드시 종료(`taskkill //F //IM python.exe`, Windows/Git-Bash 기준). 이 환경에서는 `window.innerWidth`/`getBoundingClientRect()`가 실제 뷰포트를 반영하지 못하는(0x0 등) 경우가 관측된 적이 있으니, 좌표 기반 상호작용 테스트 결과가 이상하면 먼저 뷰포트 크기부터 의심할 것.

## 3. Codex 2차 검증 루프 ("제미나이 관점" 리뷰)

이 저장소는 Claude의 Plan/Build/Review 사이클 외에, **완성된 코드에 대해 Codex CLI로 독립적인 2차 리뷰**를 돌리는 패턴을 쓴다. 목적은 리뷰어를 하나 더 두어 사각지대(보안, 국제화/시간대, 예외 처리, 접근성 등)를 넓히는 것.

### 설정 (최초 1회, `/codex:setup`)
- `codex` plugin(`openai/codex-plugin-cc` marketplace, `codex@openai-codex`)이 설치되어 있어야 한다.
- 상태 확인: `node "<플러그인 경로>/codex/<버전>/scripts/codex-companion.mjs" setup --json` — `ready: true`가 나올 때까지:
  - `codex` CLI 미설치 시 `npm install -g @openai/codex`.
  - 로그인 안 됐으면 `!codex login` (원격/헤드리스 환경은 `--device-auth`, 브라우저 불가 시 `--with-api-key`).

### ⚠️ Windows 알려진 제약: 샌드박스 백엔드 없음
`codex doctor`로 확인 가능 (`Sandbox` 섹션에 `sandbox backend disabled`로 표시됨). 이 때문에:
- `codex-companion.mjs task --write ...` (내부적으로 `sandbox: "workspace-write"` 요청)조차 실제로는 파일 읽기/쓰기가 전부 차단되고, Codex가 "읽기 전용 환경이라 검토할 수 없다"는 답만 반환한다. `--write` 플래그를 아무리 강조해도 이 플랫폼 제약은 우회되지 않는다.
- **작동하는 방법**: `codex-companion.mjs`를 거치지 말고 `codex` CLI를 직접 호출하며 `-s danger-full-access`로 샌드박스 자체를 완전히 우회한다.
  ```bash
  codex exec -s danger-full-access -C "<repo 절대경로>" - < prompt.txt
  ```
  (프롬프트는 파일로 작성해 stdin으로 넘기는 편이 따옴표/인코딩 문제를 피하기 좋다.)
- **`danger-full-access`는 명령 실행에 대한 OS 샌드박스 보호가 전혀 없다는 뜻** — 이 저장소 전체에 대해 임의 명령 실행 권한을 Codex에게 주는 것과 같다. **반드시 사용자에게 먼저 확인받고 실행할 것** (AskUserQuestion 등으로 명시적 승인을 받는다). 매 세션 재사용 가능한 결정이 아니라, 매번 위험을 다시 설명하고 승인받는다.

### 표준 절차
1. (선택) 재개 가능한 이전 Codex 스레드가 있는지 확인: `codex-companion.mjs task-resume-candidate --json`.
2. 프롬프트를 파일로 작성한다. 포함할 내용:
   - 리뷰 대상 범위 (예: `build.js`, `templates/`, `static/`, `apps/*`).
   - 이미 존재하는 리뷰 문서(예: `apps/{앱}/review.md`)를 먼저 읽고, 거기서 이미 다룬 항목은 반복하지 말라는 지시.
   - 결과를 저장소 루트의 별도 파일(예: `gemini-review.md`)에 새로 작성하라는 지시 — 기존 review.md를 덮어쓰지 않는다.
   - 코드는 직접 수정하지 말고 리뷰 문서 작성까지만 하라는 지시 (수정은 사람이 검토 후 별도로 진행).
3. `codex exec -s danger-full-access -C "<repo>" - < prompt.txt` 실행 (사용자 승인 후).
4. 결과 리뷰 문서(`gemini-review.md`)를 직접 읽는다.
5. 지적 사항 하나씩 실제 코드를 읽어 **타당성을 검증**한다 (Codex의 주장을 그대로 믿지 말고, 파일/라인을 직접 확인). 타당하지 않거나 이미 처리된 항목은 스킵하고 이유를 남긴다.
6. 타당한 항목만 직접 코드로 수정한다. 스코프가 큰 지적(예: 전면적인 sanitizer 도입)은 "지금 위협 모델에서 실제로 필요한 만큼만" 축소해서 반영한다 — CLAUDE.md의 "요청한 만큼만 구현" 원칙을 따른다.
7. `npm run build`로 회귀 확인 후, 가능하면 로컬 서버 + 브라우저 자동화로 실제 동작(콘솔 에러 없음, 핵심 인터랙션 정상)까지 검증한다.
8. 수정 내역을 사용자에게 요약 보고한다. `gemini-review.md`와 `.claude/` 하위 파일은 커밋 대상인지 매번 사용자에게 확인한다 (자동 커밋하지 않음).

## 4. 권한 설정 (`.claude/settings.json`)

```json
{
  "permissions": {
    "allow": [
      "Bash(git *)",
      "Bash(npm test)",
      "Bash(npx live-server *)"
    ],
    "deny": [
      "Bash(rm -rf *)",
      "Bash(rm -fr *)",
      "Bash(sudo *)",
      "Bash(chmod 777 *)",
      "Bash(chmod -R 777 *)",
      "Bash(curl * | sh)", "Bash(curl * | sh *)",
      "Bash(curl * | bash)", "Bash(curl * | bash *)",
      "Bash(wget * | sh)", "Bash(wget * | sh *)",
      "Bash(wget * | bash)", "Bash(wget * | bash *)"
    ]
  }
}
```

- `allow`는 git 조작, 테스트 실행, 로컬 미리보기 서버 구동을 매번 승인 없이 쓸 수 있게 한다.
- `deny`는 파괴적 파일 삭제(`rm -rf`/`rm -fr`), 권한 상승(`sudo`, `chmod 777`), 원격 스크립트를 파이프로 바로 실행하는 패턴(`curl|sh`, `wget|bash` 등 공급망 공격의 전형적 경로)을 원천 차단한다.
- 이 설정에 없는 위험한 작업(강제 push, 브랜치 삭제, git reset --hard 등)은 시스템 프롬프트의 기본 안전 수칙에 따라 **매번 사용자 확인**을 거친다 — settings.json의 allow/deny에 없다고 자동 승인되는 것이 아니다.
- Codex `danger-full-access` 실행 권한은 이 settings.json에 등록된 상시 허용이 아니다 — 위 3절대로 매번 별도 승인을 받는다.
