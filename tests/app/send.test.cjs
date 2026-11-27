// web 1.3 회귀 테스트 — AI로 보내는 것: 무료 키 한도(하루·분당) 대응, 이름 가리기
// 실행: node tests/app/send.test.cjs
const { setup, generate, stop, makeChecker, quota429, NAMES } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const rowsOf = f => f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]);
const settled = t => t.p.waitForFunction(() => !GEN.running && /⚠|마쳤|중지|멈췄/.test(GEN.msg || ''), null, { timeout: 60000 });
// 버튼을 눌러 생성을 (다시) 시작하고 끝날 때까지 — 앞선 실행의 끝 문구를 지운 뒤 눌러, 시작 전에 끝난 것으로 잘못 보지 않게 함
const press = async (t, sel) => { await t.p.evaluate(() => { GEN.msg = ''; }); await t.p.click(sel); await settled(t); await t.idle(); };
(async () => {
  let total = 0;
  try {
    { const { ok, fails } = makeChecker('하루 한도: 바로 멈추고, 가벼운 모델로 이어 만들기');
      const t = await setup(), { p, f } = t; let left = 5;
      t.gem.fail = model => /flash-lite/.test(model) ? null : (left-- > 0 ? null : quota429('day', 6, model));
      await generate(t);
      let rows = rowsOf(f); const msg = await p.evaluate(() => GEN.msg);
      ok(rows.length === 5 && rows.every(r => /완료/.test(r[4])), '한도 전에 만든 5건만 저장되고 오류 행은 남기지 않음', rows.map(r => r[4]));
      ok(t.gem.calls.length === 6, '하루 한도는 기다렸다 다시 시도하지 않고 바로 멈춤 (호출 6회)', t.gem.calls.length);
      ok(/오늘 쓸 수 있는 무료 횟수를 모두 썼습니다 \(gemini-3\.8-flash · 하루 6회\)/.test(msg) && /(오늘|내일) 오[전후] \d+시.*다시 채워집니다/.test(msg) && /남은 7건/.test(msg), '어느 모델의 하루 몇 회 한도인지, 언제 다시 채워지는지, 몇 건이 남았는지 알림', msg);
      ok(/이번에 생성 7건/.test(await p.locator('#genSummary').innerText()) && /하루 무료 횟수\(6회\)보다 많아 중간에 멈춥니다/.test(await p.locator('#genSummary').innerText()), '생성 화면: 남은 7건이 알게 된 하루 한도(6회)보다 많다고 미리 알림', await p.locator('#genSummary').innerText());
      ok(/이 모델은 오늘 무료 횟수를 모두 썼습니다/.test(await p.locator('#genReady').innerText()), '생성 화면 위쪽에도 오늘 한도를 다 썼다고 보임', await p.locator('#genReady').innerText());
      ok(await p.locator('#btnLite').isVisible(), '[가벼운 모델로 바꿔 이어서 생성] 버튼이 보임');
      const before = t.gem.models.length;
      await press(t, '#btnLite'); await wait(300);
      rows = rowsOf(f);
      ok(rows.length === 12 && rows.every(r => /완료/.test(r[4])) && /마쳤/.test(await p.evaluate(() => GEN.msg)), '버튼 한 번으로 남은 7건을 이어 만들어 12건 완성', { n: rows.length, msg: await p.evaluate(() => GEN.msg) });
      ok(t.gem.models.slice(before).length === 7 && t.gem.models.slice(before).every(m => m === 'gemini-3.5-flash-lite'), '이어 만든 7건은 가벼운 모델로 호출', t.gem.models.slice(before));
      ok(f.grid('설정', 22, 3)[19][2] === 'gemini-3.5-flash-lite' && await p.evaluate(() => State.settings.model) === 'gemini-3.5-flash-lite', '바꾼 모델이 설정 시트에도 저장됨', f.grid('설정', 22, 3)[19]);
      ok(!/가벼운 모델로 바꾸기/.test(await p.locator('#genReady').innerText()) && !(await p.locator('#btnLite').count()), '가벼운 모델을 쓰는 동안에는 바꾸라는 안내가 사라짐');
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('가벼운 모델도 하루 한도를 다 쓴 경우 · 생성 화면에서 미리 바꾸기');
      const t = await setup(), { p, f } = t;
      await t.go('gen');
      ok(/무료 키는 모델마다 하루에 쓸 수 있는 횟수가 다릅니다/.test(await p.locator('#genReady').innerText()) && !(await p.locator('#genReady button').count()), '무료 키 + 일반 모델: 하루 횟수 안내만 보이고, 한도를 겪기 전에는 모델을 바꾸라고 권하지 않음');
      await p.evaluate(() => { noteQuota('gemini-3.8-flash', { daily: true, limit: 20 }); renderGen(); });      // 어제 이 모델의 하루 한도에 걸렸던 브라우저
      ok(/이 모델은 오늘 무료 횟수를 모두 썼습니다/.test(await p.locator('#genReady').innerText()), '한도에 걸렸던 모델이면 생성 전에 알림');
      await p.locator('#genReady button', { hasText: '가벼운 모델로 바꾸기' }).click(); await t.idle(); await wait(200);
      ok(await p.evaluate(() => State.settings.model) === 'gemini-3.5-flash-lite' && !(await p.evaluate(() => GEN.running)) && !t.gem.calls.length, '[가벼운 모델로 바꾸기]는 모델만 바꾸고 생성을 시작하지는 않음');
      let left = 3; t.gem.fail = model => left-- > 0 ? null : quota429('day', 500, model);
      await press(t, '#btnGenStart');
      const msg = await p.evaluate(() => GEN.msg);
      ok(rowsOf(f).length === 3 && /gemini-3\.5-flash-lite · 하루 500회/.test(msg) && !(await p.locator('#btnLite').count()) && /한도가 다시 채워진 뒤/.test(await p.locator('#genAct').innerText()), '가벼운 모델의 한도면 바꿀 모델을 권하지 않고, 언제 이어 할 수 있는지 알림', { msg, act: await p.locator('#genAct').innerText() });
      // 한도가 풀리면(다음 날) 그대로 이어서
      t.gem.fail = null; await press(t, '#btnGenStart');
      await p.waitForFunction(() => !/오늘 무료 횟수를 모두 썼습니다/.test(document.getElementById('genReady').innerText), null, { timeout: 8000 }).catch(() => {});      // 끝난 뒤 화면을 다시 그릴 때까지
      ok(rowsOf(f).length === 12 && rowsOf(f).every(r => /완료/.test(r[4])) && !/오늘 무료 횟수를 모두 썼습니다/.test(await p.locator('#genReady').innerText()), '한도가 풀린 뒤 [생성 시작] → 남은 9건을 이어 12건 완성, 소진 표시도 사라짐');
      // 결과 화면에서 여러 건을 재생성하다 하루 한도에 걸리면 남은 것은 시도하지 않음
      await t.go('result'); t.gem.fail = model => quota429('day', 500, model); const c0 = t.gem.calls.length;
      await p.locator('#resFilters button', { hasText: '보이는 것 모두 선택' }).click(); await p.locator('#resFilters button', { hasText: /선택 12건 재생성/ }).click();
      await p.waitForFunction(() => !RV.running && !RV.busyKey, null, { timeout: 30000 }); await wait(200);
      ok(t.gem.calls.length - c0 === 1 && /무료 횟수를 모두 썼습니다/.test(await t.toast()) && rowsOf(f).every(r => /완료/.test(r[4])), '재생성 12건 중 첫 건에서 하루 한도 → 나머지는 시도하지 않고, 있던 문장은 그대로', { calls: t.gem.calls.length - c0, toast: await t.toast() });
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('분당 한도 · 원인을 알 수 없는 한도 초과');
      const t = await setup(), { p, f } = t; let hit = false;
      t.gem.fail = (model, pr, n) => n === 2 && !hit ? (hit = true, quota429('minute', 5, model, 20)) : null;
      ok(await p.evaluate(() => _getCallInterval()) === 7000, '처음에는 기본 간격(7초)');
      await generate(t);
      ok(rowsOf(f).length === 12 && rowsOf(f).every(r => /완료/.test(r[4])) && t.gem.calls.length === 13, '분당 한도는 잠깐 기다렸다 다시 받아 12건을 모두 완성 (오류로 남기지 않음)', { n: rowsOf(f).length, calls: t.gem.calls.length });
      ok(await p.evaluate(() => _getCallInterval()) === 12500, 'Google이 알려 준 분당 한도(5회)에 맞춰 다음부터 간격을 12.5초로 넓힘', await p.evaluate(() => _getCallInterval()));
      await t.close();
      // 한도 종류를 알려 주지 않는 429가 계속되는 경우: 1분 넘게 기다려도 그대로면 한 건에서 멈춤
      const t2 = await setup(); t2.gem.status = 429; await generate(t2);
      const m2 = await t2.p.evaluate(() => GEN.msg);
      ok(rowsOf(t2.f).length === 0 && t2.gem.calls.length === 3 && /기다려도 사용 한도가 풀리지 않습니다/.test(m2) && await t2.p.locator('#btnLite').isVisible(), '세 번(1분 넘게) 시도해도 한도 초과면 그 건에서 멈추고 가벼운 모델을 권함 — 건마다 몇 분씩 기다리지 않음', { rows: rowsOf(t2.f).length, calls: t2.gem.calls.length, m2 });
      ok(await t2.p.evaluate(() => _getCallInterval()) > 7000, '종류를 모르는 한도 초과 뒤에는 간격을 넓힘');
      t2.gem.status = 200; await press(t2, '#btnGenStart');
      ok(rowsOf(t2.f).length === 12 && rowsOf(t2.f).every(r => /완료/.test(r[4])), '풀린 뒤 다시 시작하면 12건을 모두 완성');
      ok(!t.errs.length && !t2.errs.length, '콘솔 오류 없음', t.errs.concat(t2.errs)); await t2.close(); total += fails(); }

    { const { ok, fails } = makeChecker('이름 가리기: 특성·메모의 학생 이름은 AI로 보내지 않음');
      const trait = '김가람은 발표를 잘하고 이나래와 사이가 좋음. 다온이를 자주 도와줌. 바다를 주제로 글을 씀.';
      const t = await setup(), { p, f } = t;
      await p.evaluate(async tr => { const st = State.data.list[0]; st.t[0] = tr; Saver.put(a1('STUDENTS', 'C' + st.row), tr);
        const g = State.data.chk.subject.groups[1], it = g.items.find(x => x.memoRow) || g.items[0]; it.memos[1] = '김가람과 짝이 되어 문제를 풂'; Saver.put(cellRef('subject', it.memoRow, 1), '김가람과 짝이 되어 문제를 풂'); await Saver.drain(); }, trait);
      await generate(t);
      const mine = t.gem.calls.filter(c => /발표를 잘하고/.test(c));
      ok(mine.length === 2 && mine.every(c => c.includes('이 학생은 발표를 잘하고 친구와 사이가 좋음. 친구를 자주 도와줌. 바다를 주제로 글을 씀.')), '그 학생 자신은 "이 학생", 다른 학생은 "친구"로 바뀌고 조사도 맞음 · 낱말 "바다를"은 그대로', (mine[0] || '').match(/.{0,20}발표를 잘하고.{0,60}/));
      ok(t.gem.calls.some(c => c.includes('친구와 짝이 되어 문제를 풂')), '관찰 메모 속 이름도 가려짐', t.gem.calls.filter(c => /짝이 되어/.test(c)).map(c => (c.match(/.{0,12}짝이 되어.{0,10}/) || [])[0]));
      ok(!t.gem.calls.some(c => NAMES.some(nm => c.includes(nm)) || /다온이/.test(c)), 'AI로 보낸 12건 어디에도 명단의 이름이 없음', t.gem.calls.map(c => NAMES.filter(nm => c.includes(nm))).filter(a => a.length));
      ok(f.grid('학생명단', 6, 3).some(r => r[2] === trait) && rowsOf(f).length === 12, '시트의 특성 원문은 바뀌지 않음');
      const info = f.grid('교과평가결과', 20, 8).slice(3).map(r => r[7]).filter(x => /짝이 되어/.test(x));
      ok(info.length === 1 && /김가람과 짝이 되어/.test(info[0]), '결과 시트의 "생성 당시 체크" 기록도 교사가 쓴 원문 그대로', info);
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n한도·이름 가리기 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
