# 제미나이 관점: 두 번째 코드 리뷰

기존 `apps/2048/review.md`, `apps/pixel-art/review.md`를 먼저 확인했다. 그 문서에서 이미 검증한 게임 규칙, 스와이프, 픽셀 드래그 보간, PNG 내보내기, 테마 동기화, 반응형 동작은 반복하지 않는다. 아래는 생성 파이프라인과 접근성·예외 환경에서 추가로 발견한 문제만 정리한 결과다.

## 발견 사항

### P1 — 게시물 입력을 HTML로 이스케이프하거나 정화하지 않아 스크립트 삽입이 가능함

- 위치: `build.js:39`, `build.js:60-65`, `build.js:77-81`
- `marked.parse(content)`는 원시 HTML을 그대로 통과시킨다. 실제로 `marked.parse('<script>alert(1)</script>')`는 script 태그를 포함한 HTML을 반환한다. 또한 frontmatter의 `title`, `description`, `date`는 HTML 텍스트·속성·`<title>`에 아무 이스케이프 없이 삽입된다.
- 따라서 Markdown 또는 frontmatter가 PR, 동기화 도구, 향후 CMS 등 신뢰 경계 밖에서 들어오는 경우 영구 XSS가 된다. 신뢰된 작성자만 쓰는 현재도 `&`, `<`, 따옴표가 포함된 정상 제목/설명은 생성 HTML을 깨뜨릴 수 있다.
- 권장: 제목·설명·날짜·URL 속성은 문맥별 HTML escape를 적용하고, 본문은 원시 HTML을 비활성화하거나 검증된 HTML sanitizer를 적용한다. slug도 링크 및 파일명에 쓰기 전 허용 문자 집합을 검증한다.

### P2 — 날짜 전용 문자열을 `new Date()`로 파싱해 빌드 실행 지역에 따라 게시일이 하루 달라짐

- 위치: `build.js:13-19`, `build.js:37-38`
- JavaScript에서 `new Date('2026-08-12')`는 UTC 자정으로 해석된다. 빌드 서버가 UTC보다 서쪽(예: 미국)인 경우 `Intl.DateTimeFormat('ko-KR')`은 현지 시간대를 기본 사용하므로 출력일이 `2026년 8월 11일`로 바뀔 수 있다. 정렬도 같은 암묵적 파싱 결과에 의존한다.
- 권장: frontmatter 날짜를 `YYYY-MM-DD` 형식으로 엄격히 검증한 뒤, 연·월·일을 직접 분리해 표시한다. 정렬은 검증된 `YYYY-MM-DD` 문자열 비교 또는 명시적 UTC 값을 사용한다.

### P2 — `localStorage` 예외가 처리되지 않아 저장소가 차단된 환경에서 앱 자체가 시작되지 않을 수 있음

- 위치: `apps/2048/game.js:9,171`, `templates/partials/head.html:6`, `static/js/theme-toggle.js:9` 및 두 앱의 같은 테마 초기화 코드
- 일부 iframe/개인정보 보호 설정/저장소 할당량 초과 환경에서 `localStorage.getItem` 또는 `setItem`은 `SecurityError`·`QuotaExceededError`를 던질 수 있다. 특히 2048은 모듈 최상단에서 `getItem`을 호출하므로 예외가 나면 이후 초기화와 게임이 전부 중단된다. 다른 페이지도 테마 초기화 또는 토글 저장 시 오류가 난다.
- 권장: 안전한 storage 접근 래퍼를 두고 `try/catch`로 감싼다. 실패 시 테마와 최고 점수는 현재 세션 메모리에서만 동작하도록 graceful degradation 한다.

### P2 — 두 웹앱의 핵심 상태와 조작이 보조기술에 제공되지 않음

- 위치: `apps/2048/index.html:42-50`, `apps/2048/game.js:212-245`, `apps/pixel-art/index.html:29-31`, `apps/pixel-art/editor.js:191-213`
- 2048 보드는 일반 `div`만으로 렌더링되고 점수/승패 변화에 `aria-live`나 보드의 텍스트 대안이 없다. 화면 읽기 사용자는 현재 타일과 이동 결과를 알 수 없다. 픽셀 에디터의 canvas도 이름, 키보드 포커스, 키보드로 셀을 선택·칠하는 경로가 없어서 포인터를 쓸 수 없는 사용자는 핵심 기능을 수행할 수 없다.
- 권장: 2048에는 보드 상태와 점수·결과를 읽어 주는 live region 및 명확한 키보드 사용 안내를 제공한다. 픽셀 에디터는 포커스 가능한 격자(또는 동등한 키보드 조작 모델)와 선택 셀·현재 색상·그리기 결과의 접근 가능한 상태를 구현한다.

## 검증

- `npm run build` 성공: 게시물 4개를 `dist/`에 생성.
- 소스 코드는 수정하지 않았고, 이 문서만 새로 추가했다.
