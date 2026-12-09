// web 1.7.3 회귀 테스트 — 항목별 보기의 "학생별 체크 수" 창
// 실행: node tests/app/tally.test.cjs
const { setup, stop, makeChecker } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let total = 0;
  try {
    const { ok, fails } = makeChecker('학생별 체크 수: 항목별 보기에서 누가 몇 개 체크됐는지 바로 보임');
    const t = await setup({}), { p } = t;
    await p.setViewportSize({ width: 1400, height: 900 });
    await t.go('check');
    ok(await p.locator('#tally').isHidden(), '학생별 보기에서는 보이지 않음');
    await p.click('#modeItem'); await wait(100);
    const rows = () => p.locator('#tallyBody .tr').evaluateAll(els => els.map(e => ({ n: +e.querySelector('b').innerText, cls: e.className })));
    const expect = () => p.evaluate(() => tallyCounts());
    let r = await rows();
    ok(await p.locator('#tally').isVisible() && r.length === await p.evaluate(() => State.data.list.length) && JSON.stringify(r.map(x => x.n)) === JSON.stringify(await expect()), '항목별 보기로 바꾸면 학생 수만큼 줄이 나오고 지금 과목의 체크 수와 같음', r.map(x => x.n));
    await p.locator('#areaTabs button', { hasText: '행동특성' }).click(); await wait(100);
    if (await p.locator('#checkBody button', { hasText: '체크 시트 만들기' }).count()) { await p.locator('#checkBody button', { hasText: '체크 시트 만들기' }).click(); await t.idle(); await p.waitForSelector('#checkBody .acch'); await wait(200); }
    const before = (await rows()).map(x => x.n);
    await p.locator('#checkBody .acch').first().click(); await wait(100);
    const open = p.locator('#checkBody .acc.open'), on = await open.locator('.sb.on').count();
    const btn = open.locator('.sb:not(.on)').first(), idx = await btn.evaluate(e => [...e.parentNode.children].indexOf(e));
    await btn.click(); await wait(100);
    r = await rows();
    ok(r[idx].n === before[idx] + 1 && r.every((x, i) => i === idx || x.n === before[i]), '학생을 누르면 그 학생의 수만 바로 1 늘어남', [before, r.map(x => x.n)]);
    await open.locator('button', { hasText: '전체 선택' }).click(); await wait(100);
    r = await rows(); const after = await expect();
    ok(JSON.stringify(r.map(x => x.n)) === JSON.stringify(after) && r.filter((x, i) => x.n > before[i]).length >= r.length - on - 1, '[전체 선택]을 눌러도 모두 바로 반영', r.map(x => x.n));
    ok(/평균 [\d.]+개 · 가장 적음 \d+ · 가장 많음 \d+/.test(await p.locator('#tallyBody').innerText()) && /행동특성 문구 기준/.test(await p.locator('#tallyBody').innerText()), '아래에 평균·가장 적음·가장 많음, 위에 무엇을 센 것인지 표시');
    await p.screenshot({ path: '/tmp/work/tally.png' });
    // [1.7.4] 이 영역의 체크만 모두 지우기 — 항목 설정은 그대로
    const items0 = await p.evaluate(() => State.data.chk.behavior.items.length), subj0 = (await p.evaluate(() => { const a = Cur.area; Cur.area = 'subject'; const c = tallyCounts(); Cur.area = a; return c; }));
    await p.click('#btnClearArea'); await t.idle(); await wait(200);
    r = await rows();
    ok(r.every(x => x.n === 0) && await p.evaluate(() => State.data.chk.behavior.items.length) === items0, '[행동특성 체크 모두 지우기]: 체크만 0이 되고 문구 목록은 그대로', r.map(x => x.n));
    ok(JSON.stringify(await p.evaluate(() => { const a = Cur.area; Cur.area = 'subject'; const c = tallyCounts(); Cur.area = a; return c; })) === JSON.stringify(subj0) && subj0.some(x => x > 0), '다른 영역(교과)의 체크는 건드리지 않음', subj0);
    await p.click('#modeStudent'); await wait(100);
    ok(await p.locator('#tally').isHidden(), '학생별 보기로 돌아가면 사라짐');
    // [1.7.5] 항목 설정: 예시는 남겨 두고 관찰 체크에서만 빼기
    await t.go('config'); await p.locator('#cfTabs button, #v-config .tabs button', { hasText: '창체 활동' }).first().click(); await wait(200);
    const all = await p.evaluate(() => CF.rows.length);
    await p.click('#cfUseOff'); await wait(100);
    await p.locator('#v-config .cfuse input').nth(0).check(); await p.locator('#v-config .cfuse input').nth(1).check();
    await p.click('#cfSave'); await t.idle(); await wait(400);
    await t.go('check'); await p.click('#modeItem'); await p.locator('#areaTabs button', { hasText: '창체' }).click(); await wait(200);
    if (await p.locator('#checkBody button', { hasText: /체크 시트 만들기|체크 시트에 반영/ }).count()) { await p.locator('#checkBody button', { hasText: /체크 시트 만들기|체크 시트에 반영/ }).click(); await t.idle(); await wait(300); }
    const shown = await p.locator('#checkBody .acc').count();
    await t.go('config'); await p.locator('#v-config .tabs button', { hasText: '창체 활동' }).first().click(); await wait(200);
    ok(all >= 10 && shown === 2 && await p.evaluate(() => CF.rows.length) === all, '[모두 사용 끄기] 뒤 두 개만 켜고 저장: 관찰 체크에는 2개만, 항목 설정에는 예시가 모두 남음', [all, shown]);
    // [1.7.6] 항목을 모두 비우고 저장하면 관찰 체크 화면의 옛 항목도 사라지고, 새로 넣으면 새 항목으로 바뀜
    await p.locator('#v-config button', { hasText: '전체 비우기' }).click(); await wait(100); await p.click('#cfSave'); await t.idle(); await wait(500);
    const actTab = async () => { await t.go('check'); await p.click('#modeItem'); await p.locator('#areaTabs button', { hasText: '창체' }).click(); await wait(300); };
    await actTab();
    ok(await p.locator('#checkBody .acc').count() === 0 && t.dialogs.some(x => /예전 항목 2개도 지울까요/.test(x)), '창체 활동을 모두 비우고 저장하면 관찰 체크 화면의 예전 항목도 사라짐 (확인을 한 번 받음)', [await p.locator('#checkBody').innerText(), t.dialogs.slice(-3)]);
    await t.go('config'); await p.locator('#v-config .tabs button', { hasText: '창체 활동' }).first().click(); await wait(200);
    await p.evaluate(() => { CF.rows = [['자율활동', '우리 반 텃밭 가꾸기', '모둠별로 텃밭을 가꿈', ''], ['동아리활동', '미디어 동아리', '영상을 만듦', '']]; cfTouch(); renderConfig(); });
    await p.click('#cfSave'); await t.idle(); await wait(500); await actTab();
    if (await p.locator('#checkBody button', { hasText: /체크 시트 만들기|체크 시트에 반영/ }).count()) { await p.locator('#checkBody button', { hasText: /체크 시트 만들기|체크 시트에 반영/ }).click(); await t.idle(); await wait(300); }
    const namesNow = await p.locator('#checkBody .acc .acct').allInnerTexts();
    ok(namesNow.length === 2 && /텃밭/.test(namesNow.join()) && /미디어/.test(namesNow.join()), '새 활동을 넣고 저장하면 관찰 체크 화면이 새 활동으로 바뀜', namesNow);
    ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails();
    { // [1.8.2] AI 생성 화면: 이미 만든 문장도 한꺼번에 다시 생성
      const { ok, fails } = makeChecker('AI 생성 화면의 [이미 만든 n건 다시 생성]');
      const { generate } = require('./harness.cjs');
      let n = 0; const t = await setup({ reply: () => '글을 읽고 생각을 말함 ' + (++n) + '번.' }), { p, f } = t;
      await generate(t);
      const before = f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]).map(r => r[1] + ':' + r[2]);
      await t.go('gen');
      ok(await p.locator('#btnGenRedo').innerText() === '이미 만든 12건 다시 생성' && await p.locator('#btnGenStart').isDisabled(), '모두 완료된 뒤: [생성 시작]은 꺼지고 [이미 만든 12건 다시 생성]이 보임', await p.locator('#btnGenRedo').innerText());
      await p.locator('#genOpts .chipbar button', { hasText: '국어' }).click(); await wait(100);
      ok(await p.locator('#btnGenRedo').innerText() === '이미 만든 6건 다시 생성', '과목을 고르면 그 과목 건수로 바뀜');
      const c0 = t.gem.calls.length; await p.click('#btnGenRedo'); await p.waitForSelector('#v-result:not([hidden])'); await p.waitForFunction(() => RV.running, null, { timeout: 5000 }).catch(() => {}); await p.waitForFunction(() => !RV.running && !RV.busyKey, null, { timeout: 60000 }); await t.idle(); await wait(300);
      const after = f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]).map(r => r[1] + ':' + r[2]);
      const kor = x => x.filter(v => /^국어:/.test(v)), mat = x => x.filter(v => /^수학:/.test(v));
      ok(t.gem.calls.length - c0 === 6 && kor(after).every(v => kor(before).indexOf(v) === -1) && JSON.stringify(mat(after)) === JSON.stringify(mat(before)) && after.length === 12, '확인을 한 번 받고 국어 6건만 새 문장으로 바뀜 (수학은 그대로, 행 수도 그대로)', [t.gem.calls.length - c0, after.length]);
      ok(t.dialogs.filter(x => /완료된 문장 6건을 지금의 체크로 새로 만들어/.test(x)).length === 1 && !t.dialogs.some(x => /선택한 6건의 문장을 새로/.test(x)) && await t.view() === 'result', '확인 창은 한 번만 뜨고, 결과 화면에서 진행됨', t.dialogs.slice(-2));
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
    { // [1.9] 특수기호: 수식 기호는 말로 바꿔 저장하고, 남은 괄호 등은 카드에 표시
      const { ok, fails } = makeChecker('특수기호: 말로 바꾸기와 표시');
      const { generate } = require('./harness.cjs');
      const t = await setup({ reply: () => '3+4=7을 계산하고 모둠 활동(토의)에서 생각을 말함. 맡은 역할을 끝까지 해냄.' }), { p, f } = t;
      await generate(t);
      const saved = f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]).map(r => r[2]);
      ok(saved.length === 12 && saved.every(x => x === '3 더하기 4는 7을 계산하고 모둠 활동(토의)에서 생각을 말함. 맡은 역할을 끝까지 해냄.'), '만들 때: + 와 = 는 말로 바뀌어 저장되고, 괄호는 그대로 둠(뜻이 여러 가지라 자동으로 바꾸지 않음)', saved[0]);
      ok(t.gem.calls.filter(c => /\[성취기준 목록\]/.test(c)).every(c => /\[특수기호 금지 — 나이스에 입력할 글임\]/.test(c) && /더하기, 빼기, 곱하기, 나누기/.test(c)), 'AI에게 특수기호를 쓰지 말고 말로 풀어 쓰라고 지시');
      await t.go('result'); await wait(300);
      const card = p.locator('#resBody .rcard').first();
      ok(await card.locator('.tag', { hasText: '특수기호: ( )' }).count() === 1 && /특수기호 2개/.test(await card.locator('.symnote').innerText()) && /활동\(토의\)에서/.test((await card.locator('.symnote').innerText()).replace(/\s+/g, '')) && await card.locator('.symfix').count() === 0, '결과 카드: 어떤 기호가 어디에 있는지 보여 줌 (자동으로 바꿀 것이 없으면 버튼은 없음)', await card.locator('.symnote').innerText());
      await card.locator('textarea').fill('5×2=10을 설명하고 생각을 말함.'); await wait(150);
      ok(await card.locator('.symfix').count() === 1, '수식 기호가 있으면 [수식 기호를 말로 바꾸기] 버튼이 보임');
      await card.locator('.symfix').click(); await wait(150);
      ok(await card.locator('textarea').inputValue() === '5 곱하기 2는 10을 설명하고 생각을 말함.' && await card.locator('.symnote').count() === 0 && card.locator('.tag', { hasText: '특수기호' }) && await card.locator('.tag', { hasText: '특수기호' }).count() === 0, '버튼을 누르면 말로 바뀌고 표시가 사라짐 (저장은 선생님이 누름)', await card.locator('textarea').inputValue());
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n학생별 체크 수 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
