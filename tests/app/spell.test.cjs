// web 1.7 회귀 테스트 — 맞춤법 제안: AI는 제안만, 앱이 거르고, 교사가 고른 것만 반영
// 실행: node tests/app/spell.test.cjs
const { open, setup, generate, stop, makeChecker, NAMES } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const isSpell = pr => /한국어 교정 전문가/.test(pr);
const S12 = ['여러 가지 사각형을 분류하고 특성 말하는 활동에서 성질을 바르게 설명함.', '분수의 덧셈 원리를 이해하고 문제를 해결할수 있음.', '모둠 활동 에서 친구의 의견을 듣고 생각을 말함.', '글의 내용을 간추려 3번 고쳐 쓰고 낱말의 뜻을 확인함.',
  '인물의 마음을 헤아리며 이야기를 실감 나게 읽음.', '발표할 내용을 차례에 맞게 정리하여 또박또박 말함.', '수 모형으로 받아올림을 확인하며 덧셈을 계산함.', '세로셈으로 두 자리 수의 덧셈을 하고 검산함.',
  '생활 속 덧셈 문제를 만들어 짝과 바꾸어 풂.', '어림한 값과 계산한 값을 견주어 봄.', '도움을 받아 일의 자리부터 차례로 더함.', '덧셈식을 그림으로 나타내어 계산 과정을 보여 줌.'];
// 가짜 교정 AI: 맞는 제안과 함께, 앱이 걸러야 하는 엉뚱한 제안도 섞어 돌려준다
const spellReply = pr => { const out = [];
  pr.slice(pr.indexOf('[문장]')).split('\n').forEach(line => { const m = /^(\d+)\. (.*)$/.exec(line); if (!m) return; const id = Number(m[1]), t = m[2], fixes = [];
    if (t.includes('특성 말하는')) fixes.push({ from: '특성 말하는 활동', to: '특성을 말하는 활동', why: '조사 빠짐' }, { from: '바르게 설명함', to: '바르게 설명한다', why: '종결 어미' }, { from: '사각형을 분류하고', to: '사각형을 정확하게 분류하고', why: '보충' });
    if (t.includes('해결할수')) fixes.push({ from: '해결할수 있음', to: '해결할 수 있음', why: '띄어쓰기' });
    if (t.includes('활동 에서')) fixes.push({ from: '활동 에서', to: '활동에서', why: '띄어쓰기' });
    if (t.includes('3번')) fixes.push({ from: '3번 고쳐', to: '4번 고쳐', why: '숫자' }, { from: '원문에 없는 말', to: '다른 말', why: '없음' });
    if (fixes.length) out.push({ id, fixes }); });
  return JSON.stringify(out); };
const texts = f => f.grid('교과평가결과', 16, 9).slice(3).filter(r => r[0]).map(r => r[2]);
(async () => {
  let total = 0;
  try {
    { const { ok, fails } = makeChecker('맞춤법 제안: 한 번에 묶어 확인 · 앱이 거름 · 고른 것만 반영');
      let n = 0; const t = await setup({ reply: pr => isSpell(pr) ? spellReply(pr) : S12[n++ % 12] }), { p, f } = t;
      await generate(t); await t.go('result');
      const card = sub => p.locator('#resBody .rcard', { has: p.locator(`textarea`) }).filter({ hasText: '' }).evaluateAll((els, sub) => els.findIndex(e => e.querySelector('textarea').value.includes(sub)), sub);
      const cardAt = async sub => p.locator('#resBody .rcard').nth(await card(sub));
      // 검토해 둔 문장에 반영해도 검토 표시가 유지되는지 보려고 먼저 하나를 검토함으로
      await (await cardAt('특성 말하는')).locator('.rvbtn').click(); await p.waitForFunction(() => document.getElementById('rvCount').innerText === '검토 1/12', null, { timeout: 8000 }).catch(() => {});
      ok(await p.locator('#btnSpell').innerText() === '맞춤법 확인 12건', '결과 검토 화면에 [맞춤법 확인 12건] 버튼', await p.locator('#btnSpell').innerText());
      const c0 = t.gem.calls.length; await p.click('#btnSpell'); await t.idle(); await p.waitForFunction(() => !SPELL.running, null, { timeout: 20000 }); await wait(200);
      const sp = t.gem.calls.slice(c0).filter(isSpell);
      ok(sp.length === 1 && S12.every(s => sp[0].includes(s.replace(/\.$/, ''))) && !NAMES.some(nm => sp[0].includes(nm)), '12문장을 한 번의 호출로 묶어 보냄 (학생 이름은 보내지 않음)', sp.length);
      ok(/틀린 곳/.test(sp[0]) && /명사형\(~함, ~음, ~됨\)으로 끝나는 것이 맞습니다/.test(sp[0]) && /낱말을 다른 낱말로 바꾸거나, 내용을 더하거나 빼지 않습니다/.test(sp[0]), 'AI에게 "분명히 틀린 곳만, 내용·문체는 바꾸지 말 것"을 지시');
      const state = () => p.locator('#resBody .rcard').evaluateAll(els => els.map(e => ({ text: e.querySelector('textarea').value, tags: [...e.querySelectorAll('.rhead .tag')].map(x => x.innerText), fixes: [...e.querySelectorAll('.spfix')].map(x => x.innerText.replace(/\s+/g, ' ')), foot: e.querySelector('.rfoot .muted').innerText, rev: e.classList.contains('rev') })));
      let cs = await state(); const of = sub => cs.find(c => c.text.includes(sub));
      ok(of('특성 말하는').fixes.length === 1 && /특성 말하는 활동 → 특성을 말하는 활동 · 조사 빠짐/.test(of('특성 말하는').fixes[0]), '맞는 제안은 카드에 "고칠 부분 → 고친 글 · 이유"로 보임', of('특성 말하는').fixes);
      ok(!cs.some(c => c.fixes.some(x => /설명한다|정확하게|4번|원문에 없는/.test(x))), '앱이 거른 제안: 명사형을 "~한다"로 바꾸기 · 낱말 더하기 · 숫자 바꾸기 · 원문에 없는 부분', cs.map(c => c.fixes).filter(a => a.length));
      ok(cs.filter(c => c.fixes.length).length === 3 && cs.filter(c => c.tags.some(x => /맞춤법 제안 1/.test(x))).length === 3 && cs.filter(c => /맞춤법 확인함/.test(c.foot)).length === 9, '제안이 있는 3문장에는 "맞춤법 제안" 표시, 나머지 9문장은 "맞춤법 확인함"', cs.map(c => [c.tags.join(), c.foot.slice(-8)]));
      ok(await p.locator('#btnSpell').innerText() === '맞춤법 확인함' && await p.locator('#btnSpell').isDisabled(), '확인을 마치면 버튼이 "맞춤법 확인함"으로 바뀜 (같은 문장을 다시 보내지 않음)');
      ok(texts(f).some(x => x.includes('특성 말하는')) && texts(f).some(x => x.includes('해결할수')), '제안만으로는 시트의 문장이 바뀌지 않음');
      // 반영 — 검토해 둔 문장
      await (await cardAt('특성 말하는')).locator('.spfix button', { hasText: '반영' }).click(); await p.waitForFunction(() => /반영해 저장/.test(document.getElementById('toast').innerText), null, { timeout: 8000 }).catch(() => {}); await wait(200);
      cs = await state();
      ok(texts(f).some(x => x === '여러 가지 사각형을 분류하고 특성을 말하는 활동에서 성질을 바르게 설명함.') && !of('특성 말하는') && of('특성을 말하는').fixes.length === 0 && !of('특성을 말하는').tags.some(x => /맞춤법/.test(x)), '[반영]을 누르면 그 부분만 고쳐 시트에 저장되고 제안이 사라짐', texts(f).filter(x => /특성/.test(x)));
      ok(of('특성을 말하는').rev && await p.locator('#rvCount').innerText() === '검토 1/12', '검토해 둔 문장은 반영 뒤에도 검토함 그대로');
      // 그대로 — 제안만 지우고 문장은 그대로
      await (await cardAt('해결할수')).locator('.spfix button', { hasText: '그대로' }).click(); await wait(200); cs = await state();
      ok(of('해결할수').fixes.length === 0 && !of('해결할수').tags.some(x => /맞춤법/.test(x)) && texts(f).some(x => x.includes('해결할수')), '[그대로]를 누르면 제안만 사라지고 문장은 바뀌지 않음');
      // 반영 — 검토하지 않은 문장은 미검토 그대로
      await (await cardAt('활동 에서')).locator('.spfix button', { hasText: '반영' }).click(); await wait(600); cs = await state();
      ok(texts(f).some(x => x === '모둠 활동에서 친구의 의견을 듣고 생각을 말함.') && !of('모둠 활동에서').rev && await p.locator('#rvCount').innerText() === '검토 1/12', '검토하지 않은 문장에 반영해도 검토함으로 바뀌지 않음 (맞춤법만 고친 것이므로)');
      // 다른 기기에서도 검토 표시 유효
      const t2 = await open({ fake: f, sheetId: t.id }); await t2.go('result');
      ok(await t2.p.locator('#rvCount').innerText() === '검토 1/12' && await t2.p.locator('#btnSpell').innerText() === '맞춤법 확인 12건', '다른 기기에서 열어도 검토 표시는 유효 · 제안은 그 기기에서 새로 확인(시트에 남기지 않음)', await t2.p.locator('#rvCount').innerText());
      await t2.close();
      // 문장을 고치는 중이거나 새로 만든 문장은 예전 제안을 쓰지 않음
      const c9 = await cardAt('3번 고쳐'); await c9.locator('textarea').fill('글의 내용을 간추려 다시 쓰고 낱말의 뜻을 확인함.'); await c9.locator('button', { hasText: /^저장$/ }).click(); await wait(600);
      ok(await p.evaluate(() => { renderResults(); return document.getElementById('btnSpell').innerText; }) === '맞춤법 확인 1건', '고쳐 저장한 문장은 다시 확인 대상이 됨 (바뀐 1건만)', await p.locator('#btnSpell').innerText());
      // AI가 한도에 걸리면 알리고 멈춤
      t.gem.status = 500; await p.click('#btnSpell'); await p.waitForFunction(() => !SPELL.running && /맞춤법 확인/.test(document.getElementById('toast').innerText), null, { timeout: 20000 }).catch(() => {}); await wait(200);
      ok(/맞춤법 확인이 0건에서 멈췄습니다|맞춤법 확인 실패/.test(await t.toast()) && await p.locator('#btnSpell').innerText() === '맞춤법 확인 1건', 'AI 호출이 실패하면 알리고, 다시 누를 수 있게 그대로 둠', await t.toast());
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('맞춤법 제안 거르기 (함수)');
      const t = await setup({ check: false }), { p } = t;
      const r = await p.evaluate(() => { const T = '여러 사각형을 분류하고 특성 말하는 활동에서 성질을 바르게 설명함. 크기를 3번 비교함.';
        const v = (from, to) => !!validFix(T, { from, to, why: '' });
        return { real: [v('특성 말하는', '특성을 말하는'), !!validFix('모둠 활동 에서 생각을 말함.', { from: '활동 에서', to: '활동에서' })],
          no: [v('설명함', '설명한다'), v('사각형을', '직사각형과 정사각형을'), v('3번', '4번'), v('없는 말', '있는 말'), v('을', '를'), v('성질을', '성질을'), v('바르게 설명함', '바르게 설명했습니다'), v('사각형을 분류하고', '사각형을 능숙하게 분류하고')],
          twice: !!validFix('문제를 풀고 문제를 만듦.', { from: '문제를', to: '문제 를' }), dist: [editDist('가나다', '가나다'), editDist('특성말하는', '특성을말하는'), editDist('가나다라', '마바사아')] }; });
      ok(r.real[0] === true && r.real[1] === true && r.no.every(x => x === false), '통과: 조사 하나 보태기, 띄어쓰기만 바꾸기 · 버림: 문체 바꾸기, 낱말 더하기·바꾸기, 숫자 바꾸기, 원문에 없는 부분, 한 글자짜리, 바뀐 것 없음', r);
      ok(r.twice === false && r.dist.join() === '0,1,4', '원문에 두 번 나오는 부분은 어디를 고칠지 알 수 없어 버림 · 글자 차이 계산', [r.twice, r.dist]);
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n맞춤법 제안 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
