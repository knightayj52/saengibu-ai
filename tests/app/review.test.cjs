// 검토 흐름 회귀 테스트 — 최종 점검(규칙 기반) 표시, 검토 완료 표시(시트 저장), 한꺼번에 검토 표시, 유사도 자동 표시, 검토한 문장만 NEIS로, 화면 문구
// 실행: node tests/app/review.test.cjs
const { open, setup, generate, stop, makeChecker } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let total = 0;
  try {
    { const { ok, fails } = makeChecker('최종 점검 표시와 검토 완료 표시');
      // 과목별로 서로 다른 문장을 주되, 몇 건은 일부러 문제 있는 문장으로 (국어 2번째: 학생 이름, 3번째: 대회 / 수학 1·2번째: 같은 문장)
      const kor = ['글의 내용을 간추려 말하고 낱말의 뜻을 사전에서 찾아 확인함.', '김가람은 글쓴이의 의견을 파악하고 자신의 생각을 말함.', '교내 독서 대회에서 상을 받을 만큼 책을 즐겨 읽음.', '인물의 마음을 헤아리며 이야기를 실감 나게 읽음.',
        '발표할 내용을 차례에 맞게 정리하여 또박또박 말함.', '친구의 발표를 듣고 궁금한 점을 질문함.'];
      const math = ['수 모형으로 받아올림을 확인하며 덧셈을 계산함.', '수 모형으로 받아올림을 확인하며 덧셈을 계산함.', '세로셈으로 두 자리 수의 덧셈을 하고 검산함.', '생활 속 덧셈 문제를 만들어 짝과 바꾸어 풂.', '어림한 값과 계산한 값을 견주어 봄.', '도움을 받아 일의 자리부터 차례로 더함.'];
      let nk = 0, nm = 0;
      const t = await setup({ reply: pr => /받아올림이 있는 덧셈/.test(pr) ? math[nm++ % math.length] : kor[nk++ % kor.length] }), { p, f } = t;
      await generate(t);
      // 생성이 끝나면 유사도 검사가 자동으로 보임
      ok(/비슷한 결과 1쌍/.test(await p.locator('#simBox').innerText()), '생성이 끝나면 [유사도 검사하기]를 누르지 않아도 결과가 보임', (await p.locator('#simBox').innerText()).slice(0, 80));
      await p.click('#btnToResult'); await p.waitForSelector('#v-result:not([hidden])'); await t.idle();
      const cards = async () => p.locator('#resBody .rcard').evaluateAll(els => els.map(e => ({ who: e.querySelector('.rhead b').innerText + (e.querySelector('.rhead .muted') ? e.querySelector('.rhead .muted').innerText : ''), tags: [...e.querySelectorAll('.rhead .tag')].map(x => x.innerText), rev: e.classList.contains('rev'), btn: (e.querySelector('.rvbtn') || {}).innerText })));
      let cs = await cards(); const tagOf = re => cs.filter(c => c.tags.some(x => re.test(x))).map(c => c.who);
      ok(tagOf(/학생 이름이 글에 있음: 김가람/).length === 1, '학생 이름이 들어간 문장에 표시', tagOf(/학생 이름/));
      ok(tagOf(/기재요령 확인: 대회/).length === 1, '"대회" 같은 기재요령 확인 낱말에 표시', tagOf(/기재요령/));
      ok(tagOf(/거의 같은 문장/).length === 2, '거의 같은 두 문장에 서로의 이름으로 표시', cs.filter(c => c.tags.some(x => /거의 같은/.test(x))).map(c => c.who + ':' + c.tags.join()));
      ok(cs.filter(c => !c.tags.length).length >= 6, '문제없는 문장에는 표시가 붙지 않음', cs.filter(c => c.tags.length).map(c => c.who + ':' + c.tags.join()));
      await p.locator('#resFilters label', { hasText: '확인 필요만' }).locator('input').check(); ok(await p.locator('#resBody .rcard').count() === cs.filter(c => c.tags.length).length, '[확인 필요만]으로 표시가 붙은 문장만 모아 봄');
      await p.locator('#resFilters label', { hasText: '확인 필요만' }).locator('input').uncheck();
      // 검토 표시
      ok(await p.locator('#rvCount').innerText() === '검토 0/12' && cs.every(c => c.btn === '검토함으로 표시'), '처음에는 검토 0/12');
      await p.locator('#resBody .rcard').nth(0).locator('.rvbtn').click(); await p.waitForFunction(() => document.getElementById('rvCount').innerText === '검토 1/12', null, { timeout: 8000 }).catch(() => {});
      const head = f.grid('교과평가결과', 3, 9)[2], row = f.grid('교과평가결과', 20, 9).slice(3).filter(r => r[0]);
      ok(head[8] === '검토' && head[7] === '생성 당시 체크' && row.filter(r => /^검토 -?\d+$/.test(r[8])).length === 1 && f.first().sheets.find(s => s.title.includes('교과평가결과')).cols >= 9, '결과 시트 I열에 검토 표시가 저장됨 (열이 모자라면 늘림)', [head[8], row.map(r => r[8]).filter(Boolean)]);
      cs = await cards(); ok(cs[0].rev && cs[0].btn === '✓ 검토함' && await p.locator('#rvCount').innerText() === '검토 1/12', '카드에 검토함 표시 · 진행 수 1/12');
      // 고쳐 쓰고 저장 → 검토함(수정)
      const iName = cs.findIndex(c => c.tags.some(x => /학생 이름/.test(x))), c2 = p.locator('#resBody .rcard').nth(iName); await c2.locator('textarea').fill('글쓴이의 의견을 파악하고 자신의 생각을 말함.'); await c2.locator('button', { hasText: /^저장$/ }).click(); await p.waitForFunction(() => document.getElementById('rvCount').innerText === '검토 2/12', null, { timeout: 8000 }).catch(() => {});
      cs = await cards(); ok(cs.filter(c => c.btn === '✓ 고쳐 쓰고 검토함').length === 1 && !cs.some(c => c.tags.some(x => /학생 이름/.test(x))), '이름을 지워 저장하면 표시가 사라지고 "고쳐 쓰고 검토함"이 됨', cs.filter(c => /고쳐/.test(c.btn)));
      // 미검토만
      await p.locator('#resFilters label', { hasText: '미검토만' }).locator('input').check(); ok(await p.locator('#resBody .rcard').count() === 10, '[미검토만]으로 남은 10건만 봄');
      await p.locator('#resFilters label', { hasText: '미검토만' }).locator('input').uncheck();
      // 다른 기기(새 탭)에서도 이어짐
      const t2 = await open({ fake: f, sheetId: t.id }); await t2.go('result');
      ok(await t2.p.locator('#rvCount').innerText() === '검토 2/12' && await t2.p.locator('#resBody .rcard.rev').count() === 2, '다른 기기에서 열어도 검토 2/12가 그대로');
      await t2.go('home'); await t2.p.waitForFunction(() => /검토함 \d+건/.test(document.getElementById('homeSteps').innerText), null, { timeout: 10000 }).catch(() => {});
      ok(/완성된 문장 12건 · 검토함 2건/.test(await t2.p.locator('#homeSteps').innerText()), '홈에 검토함 2건으로 보임', (await t2.p.locator('#homeSteps').innerText()).replace(/\n/g, ' ').slice(-120));
      await t2.close();
      // 고쳐 쓴 문장을 재생성하려 하면 알리고, 재생성하면 검토 표시가 풀림
      await p.locator('#resBody .rcard').nth(iName).locator('button', { hasText: '재생성' }).click(); await p.waitForFunction(() => !RV.running && !RV.busyKey, null, { timeout: 30000 }); await wait(300);
      ok(t.dialogs.some(d => /직접 고쳐 쓴 문장입니다/.test(d)), '직접 고쳐 쓴 문장을 재생성할 때는 고친 내용이 사라진다고 알림');
      ok(await p.locator('#rvCount').innerText() === '검토 1/12', '재생성한 문장은 검토 표시가 풀림 (새 문장이므로)', await p.locator('#rvCount').innerText());
      // 검토 표시 지우기
      await p.locator('#resBody .rcard').nth(0).locator('.rvbtn').click(); await p.waitForFunction(() => document.getElementById('rvCount').innerText === '검토 0/12', null, { timeout: 8000 }).catch(() => {});
      ok(await p.locator('#rvCount').innerText() === '검토 0/12', '다시 누르면 검토 표시가 지워짐');
      // 저장 전 수정이 있으면 검토 표시를 받지 않음
      await p.locator('#resBody .rcard').nth(2).locator('textarea').fill('고치는 중인 문장임.'); await p.locator('#resBody .rcard').nth(2).locator('.rvbtn').click(); await wait(300);
      ok(/먼저 \[저장\]/.test(await t.toast()) && await p.locator('#rvCount').innerText() === '검토 0/12', '고치던 글이 저장 전이면 먼저 저장하라고 안내');
      await p.evaluate(() => { RV.draft = {}; });
      // NEIS 입력 화면 — [1.3] 기본은 "검토함" 표시를 한 문장만
      await t.go('neis');
      ok(/"검토함" 표시를 한 문장 0건만[\s\S]*검토하지 않은 12건은 빼 두었습니다/.test(await p.locator('#neisUnrev').innerText()) && await p.locator('#neisBody .ncard').count() === 0, 'NEIS 입력 화면: 검토하지 않은 12건은 목록에서 빼고 그 사실을 알림', (await p.locator('#neisUnrev').innerText()).slice(0, 120));
      await p.click('#neisShowAll');
      ok(await p.locator('#neisBody .ncard .tag', { hasText: '미검토' }).count() > 0 && /함께 보입니다/.test(await p.locator('#neisUnrev').innerText()) && /전송 대상 6명/.test(await p.locator('#neisBar').innerText()), '[검토하지 않은 문장도 보기] → 모두 보이고 카드에 "미검토" 표시 (전송 대상도 6명)', (await p.locator('#neisBar').innerText()).match(/전송 대상 \d+명/));
      await p.reload(); await p.waitForFunction(() => typeof State !== 'undefined' && State.view && State.view !== 'loading'); await t.go('neis');
      ok(await p.locator('#neisBody .ncard').count() > 0, '이 선택은 다음에 열어도 기억됨');
      await p.click('#neisOnlyRev'); ok(await p.locator('#neisBody .ncard').count() === 0, '[검토한 문장만 보기]로 되돌림');
      await p.locator('#neisUnrev button', { hasText: '미검토 문장 보러 가기' }).click(); await p.waitForSelector('#v-result:not([hidden])'); await t.idle();
      ok(await p.locator('#resFilters label', { hasText: '미검토만' }).locator('input').isChecked(), '[미검토 문장 보러 가기] → 결과 검토 화면이 미검토만으로 열림');
      // [1.3] 다 읽은 뒤 한 번에 검토 표시 — 확인할 표시가 붙은 문장은 빠짐
      cs = await cards(); const cleanN = cs.filter(c => !c.tags.length).length, flagged = cs.length - cleanN;
      ok(cleanN >= 6 && flagged >= 1 && new RegExp(`표시가 없는 ${cleanN}건을 한 번에[\\s\\S]*${flagged}건은 하나씩`).test(await p.locator('#rvBulk').innerText()), `목록 아래에 "표시 없는 ${cleanN}건 한 번에 검토함" · 표시 붙은 ${flagged}건은 하나씩`, (await p.locator('#rvBulk').innerText()).slice(0, 140));
      const nDlg = t.dialogs.length; await p.locator('#rvBulk button').click(); await p.waitForFunction(n => document.getElementById('rvCount').innerText === `검토 ${n}/12`, cleanN, { timeout: 8000 }).catch(() => {});
      ok(t.dialogs.slice(nDlg).some(d => /모두 읽어 보셨나요/.test(d)) && await p.locator('#rvCount').innerText() === `검토 ${cleanN}/12`, '읽었는지 한 번 묻고, 한 번에 검토함으로 표시', await p.locator('#rvCount').innerText());
      cs = await cards(); ok(cs.length === flagged && cs.every(c => c.tags.length) && !(await p.locator('#rvBulk').count()), '확인할 표시가 붙은 문장만 미검토로 남음 (한꺼번에 표시되지 않음)', cs.map(c => c.who + ':' + c.tags.join()));
      ok(f.grid('교과평가결과', 20, 9).slice(3).filter(r => /^검토 -?\d+$/.test(r[8])).length === cleanN, '시트 I열에도 그만큼 저장됨');
      await t.go('neis');
      ok(new RegExp(`"검토함" 표시를 한 문장 ${cleanN}건만[\\s\\S]*검토하지 않은 ${flagged}건`).test(await p.locator('#neisUnrev').innerText()) && await p.evaluate(() => neisItems().filter(x => x.rev).length) === cleanN && !(await p.locator('#neisBody .ncard .tag', { hasText: '미검토' }).count()), `NEIS 입력 화면에는 검토한 ${cleanN}건만 올라감`, (await p.locator('#neisUnrev').innerText()).slice(0, 100));
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('홈·안내 문구');
      const t = await open(), { p } = t; await p.click('#btnCreate'); await t.idle(); await p.waitForSelector('#v-home:not([hidden])');
      await p.waitForFunction(() => /교과 성취기준/.test(document.getElementById('homeSteps').innerText), null, { timeout: 10000 });
      const step = (await p.locator('#homeSteps .step', { hasText: '평가 항목 설정' }).innerText()).replace(/\n/g, ' ');
      ok(!/완료/.test(step) && /교과 성취기준을 넣어 주세요/.test(step), '새 시트: 교과 성취기준이 없으면 "평가 항목 설정"이 완료로 보이지 않음', step);
      await t.go('settings'); ok(/가상 사례 24개/.test(await p.locator('#v-settings').innerText()), '품질 테스트 안내가 24개로 맞음');
      const all = await p.evaluate(() => document.body.innerText + [...document.querySelectorAll('script:not([src])')].map(s => s.textContent).join(''));
      ok(!/\[✅ 체크\]|\[📋 항목\]|'문구'}을|문구'}이 비어|3~4개를 중심|을\(를\)/.test(all), '없는 화면 이름·틀린 조사·낡은 안내가 남아 있지 않음', (all.match(/\[✅ 체크\]|\[📋 항목\]|'문구'}을|문구'}이 비어|3~4개를 중심|을\(를\)/g) || []).slice(0, 5));
      ok(await p.evaluate(() => josa('수업 활동', '을', '를') === '수업 활동을' && josa('예시 문구', '을', '를') === '예시 문구를'), '받침에 맞는 조사');
      const tips = t.f.first().sheets.map(s => String(s.cells['2,1'] || '')).join(' ');
      ok(!/메뉴 →/.test(tips), '새 시트의 안내 줄이 없는 메뉴를 가리키지 않음', tips.slice(0, 200));
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n검토 흐름 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
