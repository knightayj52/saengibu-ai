// web 1.6 회귀 테스트 — 문장 묶기(성취기준마다 한 문장씩 끊기는 글), 글 끝 마침표 선택
// 실행: node tests/app/style.test.cjs
const { open, setup, generate, stop, makeChecker } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const TSV4 = ['수학\t수와 연산\t[4수01-09] 분모가 같은 분수의 덧셈과 뺄셈을 한다.\t분수의 덧셈과 뺄셈 원리를 이해하고 문제를 능숙하게 해결한다.\t분수의 덧셈과 뺄셈을 한다.\t도움을 받아 분수의 덧셈을 한다.\t',
  '수학\t수와 연산\t[4수01-12] 소수의 크기를 비교한다.\t소수의 자릿값을 이해하여 크기를 바르게 비교한다.\t소수의 크기를 비교한다.\t도움을 받아 소수의 크기를 비교한다.\t',
  '수학\t도형과 측정\t[4수03-10] 여러 가지 사각형을 분류한다.\t사각형을 분류하고 성질을 설명한다.\t사각형을 분류한다.\t도움을 받아 사각형을 분류한다.\t',
  '수학\t자료와 가능성\t[4수04-02] 자료를 꺾은선그래프로 나타낸다.\t자료를 꺾은선그래프로 나타내고 해석한다.\t자료를 꺾은선그래프로 나타낸다.\t도움을 받아 꺾은선그래프로 나타낸다.\t'].join('\n');
const FOUR = '분수의 덧셈 원리를 이해하고 문제를 해결함. 소수의 크기를 바르게 비교함. 사각형을 분류하고 성질을 설명함. 자료를 꺾은선그래프로 나타냄.';
const sents = t => String(t).trim().split(/(?<=[.!?])\s+/).filter(Boolean);
const texts = f => f.grid('교과평가결과', 16, 6).slice(3).filter(r => r[0]).map(r => r[2]);
(async () => {
  let total = 0;
  try {
    { const { ok, fails } = makeChecker('문장 묶기: 성취기준 4개가 한 문장씩 끊기지 않게');
      const t = await setup({ tsv: TSV4, reply: () => FOUR }), { p, f } = t;
      await generate(t);
      const out = texts(f), calls = t.gem.calls.filter(c => /\[성취기준 목록\]/.test(c));
      const pairs = calls.map(c => { const m = c.match(/(\d)번과 (\d)번 성취기준은 연결어미/) || [], dom = k => (c.match(new RegExp('\\n  ' + k + '\\. \\[([^\\]]+)\\]')) || [])[1]; return [dom(m[1]), dom(m[2])]; });
      ok(calls.length === 6 && calls.every(c => /\[문장 구성 — 성취기준마다 한 문장씩 같은 틀로 끊어 쓰지 말 것/.test(c) && /모두 3문장으로 쓸 것/.test(c)), 'AI에게 "성취기준 4개를 3문장으로, 몇 번과 몇 번은 이어서"라고 지시 (기본: 한 곳 잇기)');
      ok(pairs.every(x => x[0] === '수와 연산' && x[1] === '수와 연산'), '잇는 두 성취기준은 영역이 같은 것(분수·소수 = 수와 연산)끼리', pairs);
      ok(out.length === 6 && out.every(x => sents(x).length === 3), 'AI가 그래도 4문장으로 끊어 오면 앱이 두 문장을 연결어미로 이어 3문장으로 만듦', out.map(x => sents(x).length));
      ok(out.every(x => x.replace(/(해결|비교|설명)(하며|하고), /, '$1함. ') === FOUR), '끝맺음만 연결형으로 바뀌고 내용은 한 글자도 달라지지 않음', out[0]);
      // 설정: 둘씩 잇기 / 잇지 않음
      const setJoin = async v => { await t.go('settings'); await p.locator(`input[name=joinmode][value=${v}]`).check(); await p.click('#btnSave'); await t.idle(); await wait(200); };
      const regenAll = async () => { await t.go('result'); const c0 = t.gem.calls.length; await p.locator('#resFilters button', { hasText: '보이는 것 모두 선택' }).click(); await p.locator('#resFilters button', { hasText: /선택 6건 재생성/ }).click(); await p.waitForFunction(() => !RV.running && !RV.busyKey, null, { timeout: 60000 }); await wait(200); return t.gem.calls.slice(c0).filter(c => /\[성취기준 목록\]/.test(c)); };
      ok(await (async () => { await t.go('settings'); return p.locator('input[name=joinmode][value=one]').isChecked(); })(), '설정 화면: 문장 잇기는 "한 곳 잇기"가 기본');
      await setJoin('pair'); let again = await regenAll();
      ok(f.grid('설정', 23, 6)[19][5] === '둘씩' && again.length === 6 && again.every(c => /모두 2문장으로 쓸 것/.test(c)) && texts(f).every(x => sents(x).length === 2), '"둘씩 잇기": 4개를 두 개씩 묶어 2문장 (설정 시트 F20에 저장)', [f.grid('설정', 23, 6)[19].slice(4, 6), texts(f).map(x => sents(x).length)]);
      await setJoin('off'); again = await regenAll();
      ok(f.grid('설정', 23, 6)[19][5] === '잇지 않음' && again.every(c => !/\[문장 구성/.test(c)) && texts(f).every(x => x === FOUR), '"잇지 않음": 지시도 잇기도 하지 않고 AI가 쓴 그대로', texts(f)[0]);
      await t.close();
      // AI가 지시대로 이어 써 왔으면 손대지 않음
      const obey = '분수의 덧셈 원리를 이해하고 문제를 해결하며 소수의 크기도 바르게 비교함. 사각형을 분류하고 성질을 설명함. 자료를 꺾은선그래프로 나타냄.';
      const t2 = await setup({ tsv: TSV4, reply: () => obey }); await generate(t2);
      ok(texts(t2.f).every(x => x === obey), 'AI가 이미 이어 쓴 글(3문장)은 그대로 둠', texts(t2.f)[0]);
      // 성취기준이 2개면 잇지 않음
      const t3 = await setup({ reply: () => '글쓴이의 의견을 파악함. 자신의 생각을 말함. 친구의 생각을 들음.' }); await generate(t3);
      ok(texts(t3.f).every(x => sents(x).length === 3) && !t3.gem.calls.some(c => /\[문장 구성/.test(c)), '성취기준이 1~2개인 과목은 지시도 잇기도 하지 않음');
      ok(!t.errs.length && !t2.errs.length && !t3.errs.length, '콘솔 오류 없음', t.errs.concat(t2.errs, t3.errs)); await t2.close(); await t3.close(); total += fails(); }

    { const { ok, fails } = makeChecker('글 끝 마침표: 찍음(기본) / 찍지 않음');
      const t = await setup({ reply: () => '모둠 활동에서 친구의 의견을 듣고 생각을 말함. 맡은 역할을 끝까지 해냄.' }), { p, f } = t;
      await generate(t);
      ok(texts(f).length === 12 && texts(f).every(x => /해냄\.$/.test(x)), '기본은 글 끝에 마침표를 찍음');
      await t.go('result'); await p.locator('#resBody .rcard').nth(0).locator('.rvbtn').click(); await p.waitForFunction(() => document.getElementById('rvCount').innerText === '검토 1/12', null, { timeout: 8000 }).catch(() => {});
      await t.go('settings');
      ok(await p.locator('input[name=enddot][value=on]').isChecked(), '설정 화면: "찍음"이 골라져 있음');
      await p.locator('input[name=enddot][value=off]').check(); await p.click('#btnSave'); await t.idle(); await wait(300);
      ok(f.grid('설정', 23, 6)[20][5] === '찍지 않음' && f.grid('설정', 23, 6)[20][4] === '⏺ 글 끝 마침표' && /마무리/.test(f.grid('설정', 23, 6)[21][4]), '"찍지 않음"을 고르면 설정 시트(F21)에 저장됨 — 마무리 문장·분량 칸은 그대로', f.grid('설정', 23, 6).slice(20, 23).map(r => r.slice(4, 6)));
      await t.go('result');
      const cards = () => p.locator('#resBody .rcard').evaluateAll(els => els.map(e => ({ text: e.querySelector('textarea').value, dirty: e.classList.contains('dirty') })));
      let cs = await cards();
      ok(cs.length === 12 && cs.every(c => /말함\. 맡은 역할을 끝까지 해냄$/.test(c.text) && !c.dirty), '이미 만든 문장에도 바로 적용: 글 끝 마침표만 빠지고 문장 사이 마침표는 그대로 (저장 안 된 수정으로 보이지도 않음)', cs[0]);
      ok(await p.locator('#rvCount').innerText() === '검토 1/12', '마침표 설정을 바꿔도 검토 표시는 풀리지 않음', await p.locator('#rvCount').innerText());
      ok(!(await p.locator('#resBody .rcard .tag', { hasText: '마침표 없이 끝남' }).count()), '"찍지 않음"일 때는 "마침표 없이 끝남" 표시가 붙지 않음');
      ok(await p.evaluate(() => neisItems().every(x => !/\.$/.test(x.text))), '나이스로 옮기는 문장에도 글 끝 마침표가 없음');
      // 새로 만드는 문장은 시트에도 마침표 없이 저장
      await p.locator('#resBody .rcard').nth(1).locator('button', { hasText: '재생성' }).click(); await p.waitForFunction(() => !RV.running && !RV.busyKey, null, { timeout: 30000 }); await wait(300);
      const now = texts(f);
      ok(now.filter(x => /해냄$/.test(x)).length === 1 && now.filter(x => /해냄\.$/.test(x)).length === 11, '설정을 바꾼 뒤 새로 만든 문장은 시트에도 마침표 없이 저장 (예전 문장은 시트에 그대로 두고 읽을 때 맞춤)', now.map(x => x.slice(-4)));
      // 다른 기기에서도 같은 설정
      const t2 = await open({ fake: f, sheetId: t.id }); await t2.go('result');
      ok(await t2.p.evaluate(() => State.settings.endDot === false) && (await t2.p.locator('#resBody .rcard textarea').evaluateAll(els => els.every(e => !/\.$/.test(e.value)))) && await t2.p.locator('#rvCount').innerText() === '검토 1/12', '다른 기기에서 열어도 "찍지 않음"과 검토 표시가 그대로');
      await t2.close();
      // 다시 "찍음"
      await t.go('settings'); await p.locator('input[name=enddot][value=on]').check(); await p.click('#btnSave'); await t.idle(); await wait(300); await t.go('result');
      cs = await cards();
      ok(cs.every(c => /해냄\.$/.test(c.text) && !c.dirty) && f.grid('설정', 23, 6)[20][5] === '찍음', '다시 "찍음"으로 바꾸면 모든 문장 끝에 마침표가 돌아옴 (마침표 없이 저장된 문장 포함)', cs.map(c => c.text.slice(-4)));
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n문장 묶기·글 끝 마침표 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
