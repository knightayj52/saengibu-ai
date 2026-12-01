# 테스트

실제 구글·Gemini·나이스에는 접속하지 않습니다. 가짜 구글 시트 서버와 가짜 Gemini를 붙여 앱 화면을 실제로 눌러 확인합니다.

## 실행

Node와 Playwright(Chromium)가 필요합니다.

```
node tests/app/flow.test.cjs          # 처음 쓰는 교사의 전 과정 (새 시트 → 명단 → 항목 → 체크 → 생성 → 결과 → NEIS)
node tests/app/reliability.test.cjs   # 신뢰성: 다른 학생 칸 저장·체크 유실·동명이인·로그인 만료·비정상 AI 답
node tests/app/review.test.cjs        # 결과 검토: 최종 점검 표시·검토 완료 표시·한꺼번에 검토 표시·검토한 문장만 NEIS로·화면 문구
node tests/app/send.test.cjs          # AI로 보내는 것: 무료 키 한도(하루·분당) 대응·가벼운 모델로 이어 만들기·이름 가리기
node tests/app/import.test.cjs        # 문서에서 가져오기: 기준안·평가지 → 수업 활동, 긴 문서 나눠 읽기, 여러 파일, 코드로 기존 항목 찾기 · 수업 장면을 학생마다 나누기
node tests/app/style.test.cjs         # 문장 묶기(성취기준마다 한 문장씩 끊기는 글 잇기)·글 끝 마침표 선택
node tests/app/spell.test.cjs         # 맞춤법 제안: 묶어 확인·앱이 거르기·고른 것만 반영·검토 표시 유지
node tests/app/tally.test.cjs         # 항목별 보기의 학생별 체크 수 창
node tests/app/prev.test.cjs          # 1학기 글에 이어 쓰기: 나이스 엑셀 불러오기·덧붙이기·기본 미전송
node tests/app/postprocess.test.cjs   # 생성 문장 후처리(명사형 변환)·문체 검사·비정상 답 판별·이름 가리기·한도 응답 읽기·문장 잇기
node tests/app/claude.test.cjs        # AI 선택: 설정에서 Claude로 바꾸기·Claude로 생성·크레딧 부족/키 오류/한도 대응·PDF·사진 변환
node tests/neis-browser.test.cjs      # 나이스 입력 도우미(확장 프로그램)
node tests/neis-security.test.cjs
```

`reliability.test.cjs` 뒤에 테스트 이름을 붙이면 그것만 돌립니다. 예: `node tests/app/reliability.test.cjs staleTabCheck`

## index.html을 고친 뒤에는

위 아홉 가지(`flow`, `reliability`, `review`, `send`, `import`, `style`, `spell`, `postprocess`, `claude`)가 모두 통과하는지 확인한 뒤 올려 주세요.
특히 체크·명단·결과를 시트에 쓰는 부분, Gemini 응답을 처리하는 부분을 건드렸다면 반드시 돌려야 합니다.

## 구성

- `app/fake-sheets.cjs` — 가짜 Google Sheets/Drive. 앱의 [새 시트 만들기] 요청을 그대로 받아 시트를 만들기 때문에 시트 구조를 따로 흉내 내지 않습니다.
- `app/fixtures/plan-64p.hwpx` — 수행평가 기준안 + 평가지 32쌍으로 된 한글 파일 모형(지어낸 내용, 학생 정보 없음). `make-hwpx.py`로 다시 만들 수 있습니다.
- `app/harness.cjs` — 임시 웹 서버, 가짜 로그인(로그인 갱신 재현), 가짜 Gemini(모델별 한도 초과 응답 흉내 포함), 가짜 Claude, 공통 준비 과정.
