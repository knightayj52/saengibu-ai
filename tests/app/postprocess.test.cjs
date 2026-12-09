// 생성 문장 후처리(_cleanOutput) · 문체 검사 · 비정상 답 판별 단위 테스트 — 앱 페이지 안의 실제 함수를 불러 확인
// 실행: node tests/app/postprocess.test.cjs
const { open, stop } = require('./harness.cjs');
(async () => {
  const t = await open();
  const r = await t.p.evaluate(() => {
    const c = _cleanOutput, d = _detectStyleIssues, st = _stripLevelMentions, bad = badAnswer, log = []; let fail = 0;
    const eq = (inp, want, note) => { const got = c(inp); if (got !== want) { fail++; log.push(['✗', note || '', '\n   입력:', inp, '\n   기대:', want, '\n   실제:', got].join(' ')); } };
    // ① 예전에 깨지던 것 — 이제는 바른 형태이거나(확실한 경우) 그대로 둠(애매한 경우)
    eq('먼저 다가가 도왔음.', '먼저 다가가 도움.');
    eq('문제를 풀었음.', '문제를 풀었음.', 'ㄹ받침은 그대로(풂) → 문체 검사가 잡음');
    eq('지도를 만들었음.', '지도를 만들었음.');
    eq('방법을 알았음.', '방법을 알았음.');
    eq('이야기를 귀 기울여 들었음.', '이야기를 귀 기울여 들었음.');
    eq('인물의 마음을 살펴보았음.', '인물의 마음을 살펴봄.');
    eq('의견을 나누었음.', '의견을 나눔.');
    eq('발표를 어려워했다가 점차 자신 있게 말함.', '발표를 어려워했다가 점차 자신 있게 말함.', '문장 중간의 했다');
    eq('뿌듯했다고 소감을 말함.', '뿌듯했다고 소감을 말함.');
    eq('재미있었다고 이야기함.', '재미있었다고 이야기함.');
    eq('발표 기회가 있었다면 더 잘 드러났을 것으로 보임.', '발표 기회가 있었다면 더 잘 드러났을 것으로 보임.');
    eq('친구를 잘 돕습니다.', '친구를 잘 돕습니다.', 'ㅂ받침은 그대로 → 경어체로 잡힘');
    eq('다음은 요청하신 특기사항입니다.\n\n국어 시간에 글을 읽고 생각을 말함.', '국어 시간에 글을 읽고 생각을 말함.', '머리말 줄');
    // ② 바르게 바뀌어야 하는 것
    [['책을 읽었음.', '책을 읽음.'], ['공을 잡았음.', '공을 잡음.'], ['역할을 맡았음.', '역할을 맡음.'], ['관심이 많았음.', '관심이 많음.'], ['어려움이 있었음.', '어려움이 있음.'], ['실수가 없었음.', '실수가 없음.'],
     ['열심히 했음.', '열심히 함.'], ['성실히 참여하였음.', '성실히 참여함.'], ['흥미를 보였음.', '흥미를 보임.'], ['귀를 기울였음.', '귀를 기울임.'], ['모둠을 이끌어냈음.', '모둠을 이끌어냄.'], ['친구에게 설명해 주었음.', '친구에게 설명해 줌.'], ['도움을 줬음.', '도움을 줌.'],
     ['칭찬을 받았음.', '칭찬을 받음.'], ['앞으로 나아갔음.', '앞으로 나아감.'], ['교실로 돌아왔음.', '교실로 돌아옴.'], ['앞장섰음.', '앞장섬.'], ['글을 썼음.', '글을 씀.'], ['활동을 마쳤음.', '활동을 마침.'], ['그림을 그렸음.', '그림을 그림.'], ['규칙을 지켰음.', '규칙을 지킴.'],
     ['방법을 익혔음.', '방법을 익힘.'], ['활동을 즐겼음.', '활동을 즐김.'], ['생각을 바꿨음.', '생각을 바꿈.'], ['의견을 나눴음.', '의견을 나눔.'], ['자료를 살펴봤음.', '자료를 살펴봄.'], ['많이 배웠음.', '많이 배움.'], ['계획을 세웠음.', '계획을 세움.'], ['속도를 맞췄음.', '속도를 맞춤.'],
     ['실력이 좋아졌음.', '실력이 좋아짐.'], ['친구를 만났음.', '친구를 만남.'], ['활동이 끝났음.', '활동이 끝남.'], ['과제를 해냈음.', '과제를 해냄.'], ['주인공이었음.', '주인공임.'], ['모범이 되었음.', '모범이 됨.'], ['잘 됐음.', '잘 됨.'],
     ['성실하게 참여합니다.', '성실하게 참여함.'], ['책 읽기를 좋아합니다.', '책 읽기를 좋아함.'], ['성장이 기대됩니다.', '성장이 기대됨.'], ['배려심이 돋보입니다.', '배려심이 돋보임.'], ['책을 읽습니다.', '책을 읽음.'], ['열심히 참여했습니다.', '열심히 참여함.'], ['관심이 많았습니다.', '관심이 많음.'],
     ['이야기를 듣습니다.', '이야기를 들음.'], ['이야기를 지었습니다.', '이야기를 지었음.'], ['열심히 했다.', '열심히 함.'], ['모범이 되었다.', '모범이 됨.'], ['흥미를 보였다.', '흥미를 보임.'], ['자신감이 있었다.', '자신감이 있음.'],
     ['노력하겠음.', '노력하겠음.'], ['관심이 있음.', '관심이 있음.'], ['마음을 전함.', '마음을 전함.'], ['처음.', '처음.'], ['친구와 웃음.', '친구와 웃음.'], ['많이 놀랐음.', '많이 놀랐음.'], ['규칙을 따랐음.', '규칙을 따랐음.'],
     ['글을 읽고 생각을 말함. 글을 읽고 생각을 말함.', '글을 읽고 생각을 말함.'], ['도움을 받아 덧셈의 일부를 계산함', '도움을 받아 덧셈의 일부를 계산함.'], ['소수 3.5와 2.5를 더함. 과정을 설명함.', '소수 3.5와 2.5를 더함. 과정을 설명함.'],
     ['**국어** 시간에 발표함.\n\n친구의 말을 들음.', '국어 시간에 발표함. 친구의 말을 들음.'], ['"책을 읽고 느낀 점을 말함."', '책을 읽고 느낀 점을 말함.']].forEach(([a, b]) => eq(a, b));
    // ③ 문체 검사
    const has = (t, k, want) => { const g = d(t).indexOf(k) !== -1; if (g !== want) { fail++; log.push(['✗ 검사', k, want ? '잡아야 함' : '잡으면 안 됨', ':', t, d(t)].join(' ')); } };
    has('문제를 풀었음.', '과거형', true); has('글을 썼음.', '과거형', true); has('많이 놀랐음.', '과거형', true); has('친구를 잘 돕습니다.', '서술형·경어체 종결', true);
    has('관심이 있음.', '과거형', false); has('노력하겠음.', '과거형', false); has('책을 읽음.', '과거형', false);
    has('또래 이상 수준의 독해력을 보임.', '성취수준 언급', false); has('수업 중 수준 높은 질문을 함.', '성취수준 언급', false); has('항상 수준 높은 발표를 함.', '성취수준 언급', false);
    has('상 수준에 해당함.', '성취수준 언급', true); has('성취수준 중에 머무름.', '성취수준 언급', true); has('수준 하.', '성취수준 언급', true);
    // ④ 등급 언급 지우기 — 문장을 깨지 않음
    const seq = (a, b) => { const g = st(a); if (g !== b) { fail++; log.push(['✗ strip\n   입력:', a, '\n   기대:', b, '\n   실제:', g].join(' ')); } };
    seq('또래 이상 수준의 독해력을 보임.', '또래 이상 수준의 독해력을 보임.'); seq('교과 성취 수준이 꾸준히 향상됨.', '교과 성취 수준이 꾸준히 향상됨.'); seq('성취 수준 상승이 기대됨.', '성취 수준 상승이 기대됨.');
    seq('성취수준 상에 해당하는 독해력을 보임.', '독해력을 보임.'); seq('덧셈에서 상 수준의 계산 능력을 보임.', '덧셈에서 계산 능력을 보임.');
    // ⑤ 비정상 답 가려내기
    const b = (t, want) => { const g = !!bad(c(t)); if (g !== want) { fail++; log.push(['✗ badAnswer', want ? '걸려야 함' : '걸리면 안 됨', ':', t, '→', bad(c(t))].join(' ')); } };
    ["I'm sorry, but I can't help with that request.", '죄송합니다. 제공된 정보만으로는 작성하기 어렵습니다. 추가 정보를 알려주시면 작성해 드리겠습니다.', '[성취기준 목록]\n1. [읽기] 글쓴이의 의견에 대한 자신의 생각을 간단히 말함.', '', '함.', '근거를 들어 (⚠️ 응답이 잘렸을 수 있음)'].forEach(t => b(t, true));
    ['도움을 받아 덧셈의 일부를 계산함.', '친구에게 죄송한 마음을 편지로 전함.', 'PPT 자료를 만들어 모둠 친구들 앞에서 발표함.', '[4국02-04] 관련 활동에서 글쓴이의 의견을 파악함.', '영어 시간에 Hello, How are you 표현을 익혀 친구와 대화함.'].forEach(t => b(t, false));
    // ⑥ [1.3] 이름 가리기 — 성+이름과 "○○이는" 꼴만 가리고, 보통 낱말일 수 있는 것은 건드리지 않음
    const NM = ['김가람', '이나래', '박다온', '최라온', '정마루', '한바다'];
    const mk = (inp, self, want) => { const got = maskNames(inp, self, NM); if (got !== want) { fail++; log.push(['✗ 이름 가리기\n   입력:', inp, '\n   기대:', want, '\n   실제:', got].join(' ')); } };
    mk('김가람은 발표를 잘함.', '김가람', '이 학생은 발표를 잘함.'); mk('이나래는 친구를 도움.', '이나래', '이 학생은 친구를 도움.'); mk('이나래가 발표함.', '이나래', '이 학생이 발표함.');
    mk('박다온과 짝 활동을 함.', '김가람', '친구와 짝 활동을 함.'); mk('박다온이 도와줌.', '김가람', '친구가 도와줌.'); mk('박다온을 도와줌.', '김가람', '친구를 도와줌.'); mk('박다온이랑 놀이함.', '김가람', '친구랑 놀이함.');
    mk('이나래와 박다온에게 설명함.', '김가람', '친구와 친구에게 설명함.'); mk('최라온으로 정함.', '김가람', '친구로 정함.'); mk('김가람이는 밝음.', '김가람', '이 학생은 밝음.'); mk('김가람의 발표를 들음.', '이나래', '친구의 발표를 들음.');
    mk('가람이는 밝고 다온이와 친함.', '김가람', '이 학생은 밝고 친구와 친함.'); mk('다온이가 어려워하자 라온이를 불러 함께 도움.', '김가람', '친구가 어려워하자 친구를 불러 함께 도움.');
    mk('바다를 조사함. 나래를 펼침. 마루를 닦음.', '김가람', '바다를 조사함. 나래를 펼침. 마루를 닦음.'); mk('아가람이는 책 속 인물임.', '김가람', '아가람이는 책 속 인물임.'); mk('', '김가람', ''); mk('모둠 활동에 적극적으로 참여함.', '김가람', '모둠 활동에 적극적으로 참여함.');
    // ⑦ [1.3] 같은 끝맺음 반복
    const fc = (t, want) => { const g = finalCheck(t, []).some(x => /같은 끝맺음/.test(x)); if (g !== want) { fail++; log.push(['✗ 끝맺음', want ? '잡아야 함' : '잡으면 안 됨', ':', t, finalCheck(t, [])].join(' ')); } };
    fc('글을 읽고 생각을 말함. 친구에게 이유를 말함. 느낀 점을 말함.', true); fc('글을 읽고 생각을 말함. 친구에게 이유를 말함. 느낀 점을 글로 씀.', false); fc('모습을 보임. 태도를 보임. 관심을 보임. 흥미를 보임.', true);
    // ⑧ [1.3] 한도 응답 읽기
    const qi = quotaInfo({ error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '20' }] }, { retryDelay: '34.5s' }] } });
    if (!(qi.daily && qi.limit === 20 && qi.retrySec === 35)) { fail++; log.push('✗ quotaInfo(하루) ' + JSON.stringify(qi)); }
    const qm = quotaInfo({ error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier', quotaValue: '5' }] }] } });
    if (!(!qm.daily && qm.perMin === 5)) { fail++; log.push('✗ quotaInfo(분당) ' + JSON.stringify(qm)); }
    const q0 = quotaInfo({ error: { message: 'Quota exceeded' } }); if (q0.daily || q0.perMin) { fail++; log.push('✗ quotaInfo(내용 없음) ' + JSON.stringify(q0)); }
    const at = quotaResetAt(Date.UTC(2026, 10, 27, 3, 0, 0)); if (new Date(at).toISOString() !== '2026-11-27T08:00:00.000Z') { fail++; log.push('✗ quotaResetAt ' + new Date(at).toISOString()); }   // 태평양 표준시 자정 = UTC 08:00
    // ⑨ [1.6] 문장 잇기 — 끝맺음만 연결형으로 바꾸고 사실은 그대로
    const jf = (w, myeo, go) => { const f = joinForms(w), got = f ? f.myeo + '/' + f.go : 'X', want = myeo ? myeo + '/' + go : 'X'; if (got !== want) { fail++; log.push('✗ 연결형 ' + w + ' → ' + got + ' (기대 ' + want + ')'); } };
    jf('해결함', '해결하며', '해결하고'); jf('풂', '풀며', '풀고'); jf('만듦', '만들며', '만들고'); jf('찾음', '찾으며', '찾고'); jf('있음', '있으며', '있고'); jf('없음', '없으며', '없고'); jf('보임', '보이며', '보이고'); jf('나타냄', '나타내며', '나타내고');
    jf('들음', '들으며', null); jf('지음', '지으며', null); jf('그음', '그으며', null); jf('즐거움', '즐거우며', null); jf('키움', '키우며', null); jf('살펴봄', '살펴보며', '살펴보고'); jf('다름', '다르며', '다르고'); jf('편임', '편이며', '편이고');
    jf('도움'); jf('마음'); jf('모습'); jf('관심'); jf('노력'); jf('그림'); jf('이름'); jf('삶');
    const j2 = (a, b, want) => { const got = joinTwo(a, b); if (got !== want) { fail++; log.push(['✗ 두 문장 잇기\n   기대:', want, '\n   실제:', got].join(' ')); } };
    j2('분수의 덧셈 원리를 이해하고 문제를 능숙하게 해결함.', '소수의 자릿값을 이해하여 크기를 바르게 비교함.', '분수의 덧셈 원리를 이해하고 문제를 능숙하게 해결하며, 소수의 자릿값을 이해하여 크기를 바르게 비교함.');
    j2('자릿값 원리를 바탕으로 크기를 비교하며 덧셈과 뺄셈을 해결함.', '여러 사각형을 살펴본 뒤 성질을 설명함.', '자릿값 원리를 바탕으로 크기를 비교하며 덧셈과 뺄셈을 해결하고, 여러 사각형을 살펴본 뒤 성질을 설명함.');
    j2('문제를 능숙하게 풂.', '또한 그래프를 해석하여 사실을 찾음.', '문제를 능숙하게 풀며, 그래프를 해석하여 사실을 찾음.'); j2('친구에게 큰 도움.', '그래프를 해석함.', null); j2('발표하는 모습.', '그래프를 해석함.', null);
    const four = '분수의 덧셈 원리를 이해하고 문제를 해결함. 소수의 크기를 바르게 비교함. 사각형을 분류하고 성질을 설명함. 자료를 꺾은선그래프로 나타냄.';
    const nS = t => t.split(/(?<=[.!?])\s+/).length, strip = t => t.replace(/(하며|하고|내며|내고), /g, '').replace(/[.,\s]/g, '');
    [0, 1, 2].forEach(k => { const out = joinSentences(four, { n: 4, joins: [k] }); if (nS(out) !== 3 || out.replace(/(해결하며|해결하고), /, '해결함. ').replace(/(비교하며|비교하고), /, '비교함. ').replace(/(설명하며|설명하고), /, '설명함. ') !== four) { fail++; log.push('✗ 문장 잇기(' + k + ') ' + out); } });
    if (joinSentences('분수의 덧셈 원리를 이해하고 문제를 해결하며 소수의 크기를 비교함. 사각형을 분류함. 자료를 그래프로 나타냄.', { n: 4, joins: [0] }) !== '분수의 덧셈 원리를 이해하고 문제를 해결하며 소수의 크기를 비교함. 사각형을 분류함. 자료를 그래프로 나타냄.') { fail++; log.push('✗ AI가 이미 이어 쓴 글(문장 수 < 성취기준 수)은 건드리지 않아야 함'); }
    if (joinSentences('가나다라를 설명함. 마바사를 해결함.', { n: 2, joins: [] }) !== '가나다라를 설명함. 마바사를 해결함.' || joinSentences(four, null) !== four) { fail++; log.push('✗ 이을 자리가 없으면 그대로여야 함'); }
    { const two = joinSentences(four, { n: 4, joins: [0, 2] }); if (nS(two) !== 2) { fail++; log.push('✗ 둘씩 잇기 ' + two); } }
    // ⑨-1 [1.6.1] 이을 자리 정하기 — 영역이 같은 성취기준끼리 먼저, 정도는 설정대로
    { const mk = doms => doms.map((d, i) => ({ domain: d, criteria: 'c' + i })), A = mk(['수와 연산', '수와 연산', '도형', '자료']), bad = [];
      for (let r = 0; r < 300; r++) {
        const one = rhythmOrder(A, 'one'), pair = rhythmOrder(A, 'pair'), off = rhythmOrder(A, 'off');
        const perm = o => o.order.length === 4 && new Set(o.order).size === 4 && A.every(x => o.order.indexOf(x) !== -1);
        if (!perm(one) || one.joins.length !== 1 || one.order[one.joins[0]].domain !== '수와 연산' || one.order[one.joins[0] + 1].domain !== '수와 연산') bad.push('one');
        if (!perm(pair) || pair.joins.length !== 2 || pair.joins[1] - pair.joins[0] < 2 || !pair.joins.some(i => pair.order[i].domain === '수와 연산' && pair.order[i + 1].domain === '수와 연산')) bad.push('pair');
        if (!perm(off) || off.joins.length) bad.push('off');
      }
      const none = rhythmOrder(mk(['', '', '', '']), 'one'), two = rhythmOrder(mk(['a', 'a']), 'pair'), five = rhythmOrder(mk(['a', 'a', 'b', 'b', 'c']), 'one'), six = rhythmOrder(mk(['a', 'b', 'c', 'd', 'e', 'f']), 'pair');
      if (bad.length || none.joins.length !== 1 || two.joins.length || five.joins.length !== 2 || six.joins.length !== 3) { fail++; log.push('✗ rhythmOrder ' + JSON.stringify([[...new Set(bad)], none.joins, two.joins, five.joins, six.joins])); }
      const firsts = new Set(); for (let r = 0; r < 60; r++) firsts.add(rhythmOrder(A, 'one').order[0].criteria); if (firsts.size < 3) { fail++; log.push('✗ 첫 성취기준이 학생마다 섞이지 않음 ' + [...firsts]); } }
    // ⑨-2 [1.6.1] 글 끝에 붙은 글자 수 표시
    { const c = (inp, want) => { const got = _cleanOutput(inp); if (got !== want) { fail++; log.push(['✗ 글자 수 표시 제거\n   입력:', inp, '\n   기대:', want, '\n   실제:', got].join(' ')); } };
      c('그래프를 해석하여 여러 사실을 찾음. (214자).', '그래프를 해석하여 여러 사실을 찾음.'); c('그래프를 해석하여 여러 사실을 찾음 (공백 포함 214자)', '그래프를 해석하여 여러 사실을 찾음.'); c('그래프를 해석하여 여러 사실을 찾음. [약 210자]', '그래프를 해석하여 여러 사실을 찾음.');
      c('길이(3.5 cm)를 재고 여러 사실을 찾음.', '길이(3.5 cm)를 재고 여러 사실을 찾음.');
      if (!finalCheck('그래프를 해석함. (214자).', []).some(x => /글자 수 표시/.test(x)) || finalCheck('길이(3.5 cm)를 잼.', []).some(x => /글자 수 표시/.test(x))) { fail++; log.push('✗ 최종 점검: 글자 수 표시'); } }
    // ⑩ [1.6] 글 끝 마침표
    const em = (t, on, want) => { const got = endMark(t, on); if (got !== want) { fail++; log.push('✗ 글 끝 마침표 [' + t + '] ' + on + ' → [' + got + '] (기대 [' + want + '])'); } };
    em('발표함. 설명함.', false, '발표함. 설명함'); em('발표함. 설명함', true, '발표함. 설명함.'); em('발표함. 설명함.', true, '발표함. 설명함.'); em('발표함. 설명함.  ', false, '발표함. 설명함'); em('', false, ''); em('3.5 cm를 잼.', false, '3.5 cm를 잼');
    // ⑪ [1.6.3] 같은 꾸밈말이 3번 이상이면 첫 번째만 남김 (칭찬하는 말만 · 범위를 한정하는 말은 그대로)
    // ⑨-2 [1.7.1] 긴 문장 나누기 · 짧은 것끼리 잇기 · 수업 활동 되풀이 정리
    { const long = '분수의 덧셈과 뺄셈 원리를 그림으로 나타내어 설명하고 여러 가지 문제를 정확하게 해결하며, 소수 두 자리 수와 소수 세 자리 수의 자릿값을 이해하여 크기를 바르게 비교하고, 여러 가지 사각형을 변과 각의 성질에 따라 분류하여 그 까닭을 친구에게 차근차근 설명함. 자료를 꺾은선그래프로 나타냄.';
      const got = splitLong(long), parts = got.split(/(?<=[.!?])\s+/);
      if (parts.length !== 3 || parts.some(x => x.length > 130) || got.replace(/(해결|비교)함\. /, m => m.replace('함. ', m[0] === '해' ? '하며, ' : '하고, ')) !== long) { fail++; log.push('✗ 긴 문장 나누기 ' + got); }
      const short = '분수의 덧셈 원리를 이해하고 문제를 해결하며, 소수의 크기도 바르게 비교함.'; if (splitLong(short) !== short) { fail++; log.push('✗ 짧은 문장을 건드림'); }
      const noSpot = '가'.repeat(140) + '함.'; if (splitLong(noSpot) !== noSpot) { fail++; log.push('✗ 나눌 자리가 없는 문장을 건드림'); }
      if (!finalCheck(long, []).some(x => /긴 문장 \(\d+자\)/.test(x)) || finalCheck(got, []).some(x => /긴 문장/.test(x))) { fail++; log.push('✗ 긴 문장 표시 ' + finalCheck(long, [])); }
      if (joinTwo('가'.repeat(60) + '를 이해하고 문제를 해결함.', '나'.repeat(60) + '를 바르게 비교함.') !== null) { fail++; log.push('✗ 115자를 넘는데 이음'); }
      // 영역이 같은 짝이 없으면 짧은 것끼리, 이으면 너무 길어질 짝은 잇지 않음
      const L = n => '가'.repeat(n), B = [{ domain: 'a', criteria: L(70) }, { domain: 'b', criteria: L(30) }, { domain: 'c', criteria: L(65) }, { domain: 'd', criteria: L(35) }]; let badPair = 0;
      for (let r = 0; r < 100; r++) { const o = rhythmOrder(B, 'one'); if (o.joins.length !== 1 || o.order[o.joins[0]].criteria.length + o.order[o.joins[0] + 1].criteria.length !== 65) badPair++; const p2 = rhythmOrder(B, 'pair'); if (p2.joins.length !== 1) badPair++; }
      const C = [{ domain: 'a', criteria: L(70) }, { domain: 'a', criteria: L(70) }, { domain: 'b', criteria: L(80) }];
      if (badPair || rhythmOrder(C, 'one').joins.length) { fail++; log.push('✗ 짧은 것끼리 잇기 ' + badPair + ' / ' + rhythmOrder(C, 'one').joins); }
      // 수업 활동: 글머리표로 이어진 칸, 단원 제목·[수업 유형] 꼬리표, 같은 문장 되풀이
      const raw = '1. 비교하며 읽어요 ▪글을 읽고 글쓴이의 의견을 파악함. ▪자신의 의견을 까닭과 함께 말함. [문제 해결 수업] ▪글을 읽고 글쓴이의 의견을 파악함. ▪자신의 의견을 까닭과 함께 말함.';
      const sc = lessonScenes(raw);
      if (sc.length !== 2 || sc[0] !== '글을 읽고 글쓴이의 의견을 파악함.' || sc[1] !== '자신의 의견을 까닭과 함께 말함.' || tidyLesson(raw) !== sc.join(' / ')) { fail++; log.push('✗ 수업 활동 정리 ' + JSON.stringify(sc)); }
      const un = unionLines('▪글을 읽고 글쓴이의 의견을 파악함. ▪자신의 의견을 까닭과 함께 말함.', '글을 읽고 글쓴이의 의견을 파악함. 자신의 의견을 까닭과 함께 말함.\n글을 읽고 글쓴이의 의견을 파악함. 친구의 의견과 견주어 봄.');
      if (un !== '▪글을 읽고 글쓴이의 의견을 파악함. ▪자신의 의견을 까닭과 함께 말함.\n친구의 의견과 견주어 봄.') { fail++; log.push('✗ 수업 활동 합치기(문장 단위) ' + JSON.stringify(un)); } }
    // ⑨-3 [1.7.2] 문항 꼴 장면 제외 · 말만 다른 같은 활동은 하나로 · 한정 표현 되풀이 표시
    { const les = '문자가 필요한 까닭을 알고 한글의 특성을 살펴봄. 한글 사랑을 실천한 인물에게 편지를 쓰며 한글을 사랑하는 마음과 다짐을 표현하고 한글의 소중함에 대해 의견을 나눔.\n한글 사랑을 실천한 인물에게 편지를 쓰며 한글을 사랑하는 마음 지니기\n한글 사랑을 실천한 인물에게 편지를 쓰며 한글을 사랑하는 마음을 표현해 봅시다.\n한글이 과학적인 문자인 까닭을 말해 봅시다.\n민수와 윤정이의 의견을 정리해 보세요.';
      const sc = lessonScenes(les);
      if (sc.length !== 2 || sc.some(x => /봅시다|보세요|지니기|민수/.test(x))) { fail++; log.push('✗ 문항 꼴·겹치는 장면 정리 ' + JSON.stringify(sc)); }
      const keep = lessonScenes('우리 지역 문제 조사하기, 해결 방안 토의하기, 캠페인 활동하기'), only = lessonScenes('우리 고장의 문제를 조사해 봅시다.'), diff = lessonScenes('제안하는 글을 읽고 내용을 살펴봄. 제안하는 글을 쓸 때 생각할 내용을 떠올려봄. 제안하는 글을 쓰는 방법을 살펴보며 주의할 점을 익힘.');
      if (keep.length !== 3 || only.length !== 1 || diff.length !== 3) { fail++; log.push('✗ 남겨야 할 장면까지 뺌 ' + JSON.stringify([keep, only, diff])); }
      const low = '의견에 대한 생각을 간단하게 제시함. 문제 해결을 위한 간단한 글을 쓰고 간단한 편지를 씀. 간단한 발표 자료를 만듦.';
      if (!finalCheck(low, []).some(x => /같은 한정 표현 4번: 간단/.test(x)) || finalCheck('생각을 간단하게 제시함. 간단한 글을 씀.', []).some(x => /한정 표현/.test(x)) || trimAdverbs(low) !== low) { fail++; log.push('✗ 한정 표현 표시 ' + finalCheck(low, [])); } }
    // ⑨-4 [1.8.3] 행동특성 문구 색: 어려움을 먼저 말하는 문구도 개선·성장 지원(연주황)
    { const grow = ['수업 시간에 공부하는 내용을 이해하는 데 종종 어려움이 있고, 여러 교과 학업성취도가 대체로 낮은 편임.', '전반적으로 학습에 대한 흥미가 낮은 편이므로, 자신이 좋아하는 분야부터 성취 경험을 쌓아 간다면 학습 의욕이 높아질 것으로 기대됨.', '학습 목표를 스스로 세우기보다 교사의 안내를 필요로 하나, 점차 스스로 계획하려는 모습이 늘고 있음.', '학습 후 스스로 되돌아보는 데 익숙하지 않으므로, 점검하는 습관을 기른다면 학습 효과가 더욱 높아질 것으로 기대됨.', '수업 중 집중이 흐트러지거나 다른 행동을 하는 경우가 있어, 좀 더 적극적으로 참여한다면 발전할 것으로 기대됨.'];
      const pos = ['배움의 중심이 자기 자신임을 잘 알고, 매 시간 바른 자세로 집중하며 적극적으로 참여함.', '예상치 못한 어려움에도 여러 방법을 탐색하며 끝까지 해결하려는 끈기가 있음.', '어려움을 겪는 친구를 먼저 돕고 배려하며 나눔을 실천하는 따뜻한 마음이 돋보임.', '실수를 두려워하지 않고 배움의 기회로 받아들이는 긍정적인 마음이 있음.', '다른 사람의 아이디어를 경청하고 필요 시 적극적으로 채택함.', '해야 할 일을 미루지 않고 계획을 세워 실천하며 자신의 생활을 성실히 관리함.'];
      const badG = grow.filter(x => !isGrowthPhrase(x)), badP = pos.filter(x => isGrowthPhrase(x));
      if (badG.length || badP.length) { fail++; log.push('✗ 행동특성 문구 색 판별 ' + JSON.stringify([badG, badP])); } }
    // ⑨-5 [1.8.4] 1학기 글의 마무리 문장 찾기·옮기기
    { const A = '수업에 집중함. 친구를 도움.', C = '앞으로도 성장을 이어 갈 것으로 기대됨.', D = '꾸준히 발전하는 모습이 인상적임.';
      const t1 = prevTail(A + ' ' + C), t2 = prevTail(A + ' ' + C + ' ' + D), t3 = prevTail(A), t4 = prevTail(C), t5 = prevTail('발전이 기대됨. ' + A + ' 책을 즐겨 읽음.');
      if (!t1 || t1.head !== A || t1.tail !== C || !t2 || t2.tail !== C + ' ' + D || t3 || t4 || t5) { fail++; log.push('✗ 마무리 문장 찾기 ' + JSON.stringify([t1, t2, t3, t4, t5])); }
      if (prevJoin(A + ' ' + C, '맡은 일을 해냄', 'behavior') !== A + ' 맡은 일을 해냄. ' + C || prevJoin(A + ' ' + C, '맡은 일을 해냄.', 'activity') !== A + ' ' + C + ' 맡은 일을 해냄.' || prevJoin(A, '맡은 일을 해냄.', 'behavior') !== A + ' 맡은 일을 해냄.' || prevJoin(A + ' ' + C, '', 'behavior') !== A + ' ' + C) { fail++; log.push('✗ 마무리 문장 옮겨 붙이기 ' + prevJoin(A + ' ' + C, '맡은 일을 해냄', 'behavior')); } }
    // ⑨-6 [1.8.5] 1학기 글과 비슷한 문구·활동 찾기 (표시용)
    { State.sheet = State.sheet || { id: 'x' }; const keep = PREV._c, kid = PREV._id; PREV._id = State.sheet.id;
      PREV._c = { mode: {}, limit: {}, data: { behavior: { '가': { base: '발표와 질문에 자신 있게 참여하며 친구들의 다양한 의견을 존중하고 진지하게 경청하는 태도가 돋보임. 자신의 물건을 스스로 정리하고 관리하는 습관을 꾸준히 기르면 발전할 것으로 기대됨.' } },
        '자율활동': { '가': { base: '학급 규칙 정하기 활동에 적극 참여함. 학급 임원 선거에서는 후보자 공약을 꼼꼼히 살피고 신중하게 투표함. 성교육 활동을 통해 생명 존중의 마음을 다짐.' } } } };
      const b1 = prevLike('behavior', '가', '발표와 질문에 자신감 있게 참여하고, 친구의 의견도 존중하며 경청하는 자세가 바름.'), b2 = prevLike('behavior', '가', '다양한 책을 즐겨 읽으며 책 속 정보를 비판적으로 검토함.'), b3 = prevLike('behavior', '나', '발표와 질문에 자신감 있게 참여하고, 친구의 의견도 존중하며 경청하는 자세가 바름.'), b4 = prevLike('behavior', '가', '배움의 중심이 자기 자신임을 잘 알고, 매 시간 바른 자세로 집중하며 적극적으로 참여함.');
      const a1 = prevLike('activity', '가', '성교육 몸과 마음의 변화를 이해함', '성교육'), a2 = prevLike('activity', '가', '전교학생회 임원선거 전교학생회 임원선거에 참여함', '전교학생회 임원선거'), a3 = prevLike('activity', '가', '순천만 생태체험학습 갯벌과 갈대밭을 둘러봄', '순천만 생태체험학습'), a4 = prevLike('activity', '가', '학급자치활동 1인 1역을 정해 참여함', '학급자치활동');
      if (!/^발표와 질문에/.test(b1) || b2 || b3 || b4 || !/^성교육 활동/.test(a1) || !/^학급 임원 선거/.test(a2) || a3 || a4) { fail++; log.push('✗ 1학기 글과 비슷한 내용 찾기 ' + JSON.stringify([b1, b2, b3, b4, a1, a2, a3, a4])); }
      PREV._c = keep; PREV._id = kid; }
    // ⑨-7 [1.9] 특수기호: 수식 기호는 말로, 나머지는 찾아서 표시
    { const cases = [['3+4=7을 계산함.', '3 더하기 4는 7을 계산함.'], ['덧셈(+)과 뺄셈(-)의 관계를 이해함.', '덧셈과 뺄셈의 관계를 이해함.'], ['12 × 3 = 36임을 설명함.', '12 곱하기 3은 36임을 설명함.'], ['24÷6을 몫으로 나타냄.', '24 나누기 6을 몫으로 나타냄.'], ['5-3=2를 그림으로 나타냄.', '5 빼기 3은 2를 그림으로 나타냄.'], ['7 - 2를 수직선에 나타냄.', '7 빼기 2를 수직선에 나타냄.'], ['6*7을 암산함.', '6 곱하기 7을 암산함.'], ['정답률 80%를 보임.', '정답률 80퍼센트를 보임.'],
        ['3-4학년 수준의 글을 읽음.', '3-4학년 수준의 글을 읽음.'], ['모둠 활동(토의)에서 의견을 냄.', '모둠 활동(토의)에서 의견을 냄.'], ['분수의 덧셈과 뺄셈 원리를 이해하고, 문제를 해결함.', '분수의 덧셈과 뺄셈 원리를 이해하고, 문제를 해결함.'], ['길이 3.5 cm인 선분을 그림.', '길이 3.5 cm인 선분을 그림.']];
      const bad = cases.filter(c => plainSymbols(c[0]) !== c[1]).map(c => c[0] + ' → ' + plainSymbols(c[0]));
      const f1 = finalCheck('모둠 활동(토의)에서 3-4학년 수준의 글을 읽고 1/2을 설명함.', []), f2 = finalCheck('분수의 덧셈과 뺄셈 원리를 이해하고, 문제를 해결함.', []), f3 = finalCheck('준언어·비언어적 표현을 사용하며 "고운 말"을 실천함.', []);
      if (bad.length || !f1.some(x => x === '특수기호: ( ) - /') || f2.some(x => /특수기호/.test(x)) || f3.some(x => /특수기호/.test(x))) { fail++; log.push('✗ 특수기호 ' + JSON.stringify([bad, f1, f2, f3])); } }
    { const ta = (inp, want) => { const got = trimAdverbs(inp); if (got !== want) { fail++; log.push(['✗ 꾸밈말 줄이기\n   입력:', inp, '\n   기대:', want, '\n   실제:', got].join(' ')); } };
      ta('꺾은선그래프로 정확하게 나타내고 여러 사실을 찾음. 마름모로 정확하게 구분하며 성질을 바르게 설명함. 문제를 능숙하게 풀며, 덧셈과 뺄셈을 능숙하게 하며 크기를 정확하게 비교함.', '꺾은선그래프로 정확하게 나타내고 여러 사실을 찾음. 마름모로 구분하며 성질을 바르게 설명함. 문제를 능숙하게 풀며, 덧셈과 뺄셈을 능숙하게 하며 크기를 비교함.');
      ta('원리를 정확히 이해함. 도형을 정확하게 구분함. 크기를 정확히 비교함.', '원리를 정확히 이해함. 도형을 구분함. 크기를 비교함.');
      ta('내용을 간단하게 정리함. 문제를 간단하게 풂. 생각을 간단하게 말함.', '내용을 간단하게 정리함. 문제를 간단하게 풂. 생각을 간단하게 말함.');
      ta('문제를 능숙하게 풀고 크기를 능숙하게 비교함.', '문제를 능숙하게 풀고 크기를 능숙하게 비교함.'); ta('친구에게 설명함. 친구에게 물음. 친구에게 알림.', '친구에게 설명함. 친구에게 물음. 친구에게 알림.'); ta('', '');
      if (finalCheck(trimAdverbs('원리를 정확히 이해함. 도형을 정확하게 구분함. 크기를 정확히 비교함.'), []).some(x => /꾸밈말/.test(x))) { fail++; log.push('✗ 줄인 뒤에도 꾸밈말 표시가 남음'); } }
    return { fail, log };
  });
  r.log.forEach(l => console.log(l));
  console.log(r.fail ? `실패 ${r.fail}건` : '후처리 테스트 모두 통과'); await stop(); process.exit(r.fail ? 1 : 0);
})();
