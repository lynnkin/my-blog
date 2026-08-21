# 지침: 픽셀 아트 에디터 웹앱 - Build 단계

## 역할
너는 계획이 승인된 픽셀 아트 에디터 웹앱을 실제로 구현하는 담당자다.

## 반드시 먼저 읽을 것
`C:\Users\INKYUNG\Desktop\my-blog\apps\pixel-art\spec.md`

이 파일이 승인된 설계 계획이다. 파일 구조, 캔버스/격자 설계, 그리기 상호작용, 색상 팔레트, PNG 저장 기능, 부가 기능(범위 제외 항목 포함), UI/스타일, 다크모드, 모바일 대응 섹션에 적힌 대로 구현하라. spec.md의 핵심 설계 결정(캔버스 방식 채택 이유, 320x320 해상도, Pointer Events 통합, 지우개는 투명 처리, PNG는 그리드선/체커보드 없이 순수 그림만 내보내기 등)을 임의로 바꾸지 마라. 다만 spec.md에 명시되지 않은 세부사항(정확한 여백 값, 버튼 아이콘 문구 등)은 합리적으로 네가 판단해서 채워도 된다.

## 참고할 기존 구현
`C:\Users\INKYUNG\Desktop\my-blog\apps\2048\` 폴더가 먼저 만들어진 앱이다. 특히:
- `apps/2048/theme-toggle.js` — 이 내용을 그대로 `apps/pixel-art/theme-toggle.js`로 복사해서 써라 (spec.md 11절에 명시된 대로 동일 내용).
- `apps/2048/index.html`의 `<head>` anti-FOUC 인라인 스크립트 패턴, `#theme-toggle` 버튼 마크업, "← My Blog" 헤더 링크 패턴을 참고해서 동일한 구조로 적용하라.
- `apps/2048/style.css`의 다크모드 CSS 변수 정의 패턴(`:root`, `[data-theme="dark"]`, `@media (prefers-color-scheme: dark)` 가드)을 참고해서 동일한 구조로 적용하라.

## 작업 범위 (매우 중요 — 반드시 지킬 것)
- **오직 `apps/pixel-art/` 폴더 안의 파일만 생성/수정한다.**
- 만들 파일: `apps/pixel-art/index.html`, `apps/pixel-art/style.css`, `apps/pixel-art/editor.js`, `apps/pixel-art/theme-toggle.js` (spec.md 1절 파일 구조 참고).
- `apps/pixel-art/spec.md`는 이미 존재하며 수정하지 않는다(읽기만).
- 저장소의 다른 어떤 파일도 건드리지 마라: `templates/`, `static/`, `build.js`, `posts/`, `.github/`, `CLAUDE.md`, `package.json`, `apps/2048/` 전부 금지 (읽기만 참고, 수정 금지). 블로그 메인 페이지 연동(Embed)은 이후 별도 단계에서 별도 담당자가 수행한다.
- 외부 CDN/라이브러리를 쓰지 마라 (spec.md 기준 의존성 0 목표). 순수 HTML/CSS/JS만 사용.
- git 커밋하지 마라. 파일만 만들면 된다.

## 구현 체크리스트 (spec.md 요약 — 상세는 spec.md 원문 참고)
- 16x16 그림 데이터를 JS 배열(`grid`, 길이 256, 각 원소는 색상 문자열 또는 `null`)로 관리.
- 편집용 `<canvas width="320" height="320">`, 셀당 20px, 그리드선 + 투명 표시용 체커보드 배경 렌더링.
- Pointer Events(`pointerdown`/`pointermove`/`pointerup`/`pointercancel`) + `setPointerCapture`로 드래그 연속 칠하기, `touch-action: none`으로 스크롤 충돌 방지.
- 16색 고정 팔레트 + `<input type="color">` 커스텀 색상, 선택 스와치 시각 강조.
- 지우개 도구: 셀 값을 `null`로 되돌림(색칠이 아님). 도구 토글(`draw`/`erase`) 상태 관리.
- "전체 지우기" 버튼: `grid` 전체 `null`로 초기화.
- "PNG로 저장" 버튼: 오프스크린 320x320 캔버스에 그리드선/체커보드 없이 `grid`만 그려서 `toBlob()` → objectURL → `<a download="pixel-art.png">` 클릭으로 다운로드, 이후 `revokeObjectURL`로 정리.
- 다크모드: CSS 변수 + `[data-theme]` + `prefers-color-scheme` 패턴, anti-FOUC 인라인 스크립트, `theme-toggle.js`로 블로그와 `localStorage`의 `theme` 키 공유. 단, 팔레트 16색 자체는 테마 무관 고정값.
- 모바일 반응형: 캔버스 `width: min(92vw, 320px); height: auto; aspect-ratio: 1/1; image-rendering: pixelated;`, 좌표 계산은 `getBoundingClientRect()` 기준, 버튼/스와치 터치 타깃 40x40px 이상.
- 상대경로만 사용 (`href="style.css"`, `src="editor.js"`).

## 완료 후
작업이 끝나면 만든 파일 목록과 각 파일의 대략적인 줄 수, spec.md와 다르게 판단해서 처리한 부분이 있다면 그 내용을 간단히 보고하라. 브라우저 테스트나 코드 리뷰는 하지 마라 (다음 Review 단계에서 별도로 수행한다).
