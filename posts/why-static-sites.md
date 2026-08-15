---
title: Why I Chose a Static Site
date: 2026-07-15
description: A short note on why plain HTML/CSS/JS beats a framework for a personal blog.
---

개인 블로그 정도의 규모에서는 무거운 프레임워크 없이도 충분합니다. 빌드 스크립트 하나로
마크다운을 HTML로 바꾸고, 나머지는 순수 HTML/CSS/JS로 처리합니다.

## 예시 코드 블록

```js
function greet(name) {
  return `Hello, ${name}!`;
}
```

이 정도 구조면 유지보수도 쉽고, 어디에 배포하든 그대로 동작합니다.
