# 테스트

실제 구글·Gemini·나이스에는 접속하지 않습니다. 가짜 구글 시트 서버와 가짜 Gemini를 붙여 앱 화면을 실제로 눌러 확인합니다.

## 실행

Node와 Playwright(Chromium)가 필요합니다.

```
node tests/app/flow.test.cjs          # 처음 쓰는 교사의 전 과정 (새 시트 → 명단 → 항목 → 체크 → 생성 → 결과 → NEIS)
node tests/app/reliability.test.cjs   # 신뢰성: 다른 학생 칸 저장·체크 유실·동명이인·로그인 만료·비정상 AI 답
node tests/app/review.test.cjs        # 결과 검토: 최종 점검 표시·검토 완료 표시·유사도 자동 표시·NEIS 화면 안내·화면 문구
node tests/app/postprocess.test.cjs   # 생성 문장 후처리(명사형 변환)·문체 검사·비정상 답 판별
node tests/neis-browser.test.cjs      # 나이스 입력 도우미(확장 프로그램)
node tests/neis-security.test.cjs
```

`reliability.test.cjs` 뒤에 테스트 이름을 붙이면 그것만 돌립니다. 예: `node tests/app/reliability.test.cjs staleTabCheck`

## index.html을 고친 뒤에는

위 네 가지(`flow`, `reliability`, `review`, `postprocess`)가 모두 통과하는지 확인한 뒤 올려 주세요.
특히 체크·명단·결과를 시트에 쓰는 부분, Gemini 응답을 처리하는 부분을 건드렸다면 반드시 돌려야 합니다.

## 구성

- `app/fake-sheets.cjs` — 가짜 Google Sheets/Drive. 앱의 [새 시트 만들기] 요청을 그대로 받아 시트를 만들기 때문에 시트 구조를 따로 흉내 내지 않습니다.
- `app/harness.cjs` — 임시 웹 서버, 가짜 로그인(로그인 갱신 재현), 가짜 Gemini, 공통 준비 과정.
