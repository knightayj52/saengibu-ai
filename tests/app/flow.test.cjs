// 처음 쓰는 교사의 전 과정 회귀 테스트: 새 시트 → 학생명단 → 항목 설정 → 관찰 체크 → AI 생성 → 결과 검토 → NEIS 입력
// 실행: node tests/app/flow.test.cjs
const { open, setup, generate, stop, levelRow, makeChecker, NAMES } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let total = 0;
  try {
    { const { ok, fails } = makeChecker('새 시트부터 NEIS 입력까지');
      let n = 0; const t = await setup({ check: false, reply: pr => `수업에서 배운 내용을 바탕으로 과제를 해냄(${++n}번째). 자신의 생각을 친구들과 나눔.` }), { p, f } = t;
      ok(['학생명단', '교과평가설정', '교과평가체크', '창체활동설정', '행동특성'].every(x => f.first().sheets.some(s => s.title.includes(x))), '새 시트에 필요한 탭이 만들어짐', f.first().sheets.map(s => s.title));
      ok(f.grid('학생명단', 10, 2).slice(3, 9).map(r => r[1]).join() === NAMES.join(), '학생 6명이 번호순으로 명단 시트에 들어감');
      ok(await p.evaluate(() => State.data.chk.subject.groups.map(g => g.subject + ':' + (g.lesson ? '수업활동' : '-')).join()) === '국어:수업활동,수학:-', '붙여넣은 성취기준 2개가 체크 화면 항목이 되고 수업 활동이 연결됨');
      // 화면에서 직접 체크: 3번 박다온의 국어를 '하'로
      await t.go('check'); await p.click('#modeStudent'); await p.selectOption('#stuSel', '2');
      await p.evaluate(() => { Saver.checkedAt = 0; });                                    // 저장 전에 시트 구조를 실제로 다시 확인하게 함 (바뀐 것이 없으면 그대로 저장돼야 함)
      await p.locator('#checkBody .crit').first().locator('button').nth(2).click();      // 상·중·하 순서의 세 번째 = 하
      await p.waitForFunction(() => Saver.q.size === 0 && !Saver.busy); await wait(200);
      const low = levelRow(f, '국어', '하'); ok(low['박다온'] === true && Object.values(low).filter(Boolean).length === 1, '체크가 그 학생의 칸에만 저장됨', low);
      ok(/저장됨/.test(await p.locator('#saveState').innerText()), '"✓ 저장됨" 표시');
      await p.evaluate(async () => { const c = State.data.chk.subject; c.groups.forEach((g, gi) => { State.data.list.forEach((s, si) => setLevel(g, si, ['상', '중', '하'][(si + gi) % 3])); }); await Saver.drain(); });
      // 생성
      await t.go('gen'); ok(/이번에 생성 12건/.test(await p.locator('#genSummary').innerText()), '생성 대상 12건(6명 × 2과목)', await p.locator('#genSummary').innerText());
      await generate(t);
      const rows = f.grid('교과평가결과', 20, 8).slice(3).filter(r => r[0]);
      ok(rows.length === 12 && rows.every(r => /완료/.test(r[4])) && new Set(rows.map(r => r[0] + r[1])).size === 12, '12건이 학생·과목별로 한 행씩 완료', rows.map(r => r[0] + r[1] + r[4]));
      const kor = t.gem.calls.find(c => /글쓴이의 의견과 이유를 정확하게 파악하고/.test(c));
      ok(!!kor && /이 성취기준으로 한 수업 활동\(반 전체 공통\): 다른 의견이 담긴 글을 읽고/.test(kor), '프롬프트에 체크한 수준 문장과 수업 활동이 들어감');
      ok(!t.gem.calls.some(c => NAMES.some(nm => c.includes(nm))), 'AI로 보내는 글에 학생 이름이 없음');
      ok(f.grid('설정', 23, 3)[21][2] >= 12, '오늘 AI 호출 수가 설정 시트에 기록됨 (좌표 확인 대상이 아닌 저장도 정상)', f.grid('설정', 23, 3)[21]);
      // 결과 검토: 고쳐서 저장, 한 건 재생성
      await p.click('#btnToResult'); await p.waitForSelector('#v-result:not([hidden])'); await t.idle();
      ok(await p.locator('#resBody .rcard').count() === 12, '결과 카드 12개');
      const card = p.locator('#resBody .rcard').first(), who = (await card.innerText()).split('\n')[0];
      await card.locator('textarea').fill('교사가 직접 고쳐 쓴 문장임.'); await card.locator('button', { hasText: /^저장$/ }).click(); await p.waitForFunction(() => Object.keys(RV.draft).length === 0); await wait(200);
      const after = f.grid('교과평가결과', 20, 8).slice(3).filter(r => r[0]);
      ok(after.filter(r => r[2] === '교사가 직접 고쳐 쓴 문장임.').length === 1 && after.filter((r, i) => r[2] !== rows[i][2]).length === 1, '고친 문장이 그 행에만 저장됨 (' + who.trim() + ')');
      await p.locator('#resBody .rcard').nth(1).locator('button', { hasText: '재생성' }).click(); await p.waitForFunction(() => !RV.running && !RV.busyKey, null, { timeout: 30000 }); await wait(300);
      const re = f.grid('교과평가결과', 20, 8).slice(3).filter(r => r[0]);
      ok(/13번째/.test(re[1][2]) && re.filter((r, i) => r[2] !== after[i][2]).length === 1, '재생성은 그 한 건만 새 문장으로 바꿈', re[1][2]);
      await t.go('neis'); ok(await p.evaluate(() => neisItems().length) === 12, 'NEIS 입력 대상 12건');
      // 학생 삭제: 남은 학생의 체크는 이름을 따라감
      const before = levelRow(f, '수학', '상');
      await t.go('roster'); await p.locator('#rosterList .srow').nth(1).locator('.xbtn').click(); await t.idle(); await p.waitForFunction(() => State.data.list.length === 5);
      const now = levelRow(f, '수학', '상');
      ok(Object.keys(now).length === 5 && !('김가람' in now) && Object.keys(now).every(k => now[k] === before[k]), '학생을 지워도 남은 학생의 체크는 그대로(이름 기준)', now);
      // 다른 기기(새 탭)에서 같은 시트를 열면 진행 상황이 이어짐
      const t2 = await open({ fake: f, sheetId: t.id }); await t2.p.waitForSelector('#v-home:not([hidden])');
      await t2.p.waitForFunction(() => /완료/.test(document.getElementById('homeSteps').innerText) && /\d+ \/ \d+건/.test(document.getElementById('homeSteps').innerText), null, { timeout: 15000 }).catch(() => {});
      ok(/학생명단[\s\S]*5명/.test(await t2.p.locator('#homeSteps').innerText()) && /10 \/ 10건 완료/.test(await t2.p.locator('#homeSteps').innerText()), '새 탭의 홈에 명단 5명 · 생성 10/10건 완료로 보임', (await t2.p.locator('#homeSteps').innerText()).replace(/\n/g, ' ').slice(0, 300));
      ok(!t.errs.length && !t2.errs.length, '콘솔 오류 없음', t.errs.concat(t2.errs)); await t.close(); await t2.close(); total += fails(); }

    { const { ok, fails } = makeChecker('창체·행동특성: 체크 → 생성 → 변경 감지');
      const t = await setup({ check: false, reply: pr => /행동특성/.test(pr) ? '친구의 말을 끝까지 듣고 자신의 생각을 차분하게 말함.' : '학급 회의에서 의견을 내고 맡은 역할을 실천함.' }), { p, f } = t;
      await t.go('check');
      for (const k of ['activity', 'behavior']) { await p.evaluate(kind => runRebuild(kind, false, '체크 시트를 만들었습니다.'), k); await t.idle(); await p.waitForFunction(kind => State.data.chk[kind] && State.data.chk[kind].aligned, k); }
      await p.evaluate(async () => { Saver.checkedAt = 0; const a = State.data.chk.activity.items, b = State.data.chk.behavior.items;
        State.data.list.forEach((s, si) => { setBool('activity', a[si % 3], si, true); setBool('behavior', b[si], si, true); setBool('behavior', b[si + 10], si, true); });
        a[0].memos[0] = '회의 진행을 맡음'; Saver.put(cellRef('activity', a[0].memoRow, 0), '회의 진행을 맡음'); await Saver.drain(); });
      const act = f.grid('창체활동체크', 12, 10), names = act[2].map(x => String(x).split('\n')[0]);
      ok(act[3][names.indexOf('김가람')] === true && act[4][names.indexOf('김가람')] === '회의 진행을 맡음' && act[3].filter(v => v === true).length === 2, '창체 체크와 개인 메모가 그 학생 칸에 저장됨 (구조 확인을 거쳐도 정상 저장)');
      for (const k of ['activity', 'behavior']) { await t.go('gen'); await p.evaluate(kind => { GEN.kind = kind; renderGen(); }, k); await p.click('#btnGenStart'); await p.waitForFunction(() => !GEN.running && /마쳤/.test(GEN.msg || ''), null, { timeout: 60000 }); await t.idle(); }
      const ar = f.grid('창체활동결과', 20, 7).slice(3).filter(r => r[0]), br = f.grid('행동특성결과', 20, 7).slice(3).filter(r => r[0]);
      ok(ar.length === 6 && ar.every(r => /완료/.test(r[5])) && br.length === 6 && br.every(r => /완료/.test(r[5])), '창체 6건 · 행동특성 6건 완료', { 창체: ar.length, 행동: br.length });
      ok(/메모: 회의 진행을 맡음/.test(ar.find(r => r[0] === '김가람')[2]) && t.gem.calls.some(c => /회의 진행을 맡음/.test(c)), '개인 메모가 결과 시트의 선택 활동과 프롬프트에 들어감');
      await t.go('check'); await p.evaluate(async () => { setBool('behavior', State.data.chk.behavior.items[20], 0, true); await Saver.drain(); });
      await t.go('result'); await p.evaluate(() => { RV.kind = 'behavior'; renderResults(); });
      const changed = await p.locator('#resBody .rcard').evaluateAll(els => els.filter(e => [...e.querySelectorAll('.tag')].some(x => /생성 후 체크가 바뀜/.test(x.innerText))).map(e => e.innerText.split('\n')[0].trim()));
      ok(changed.length === 1 && /김가람/.test(changed[0]), '행동특성: 생성 뒤 체크를 더한 학생에게만 "생성 후 체크가 바뀜"', changed);
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('명단 편집 안전장치');
      const t = await setup(), { p } = t;
      await t.go('roster'); await p.fill('#addNames', '김가람'); await p.click('#btnAdd'); await wait(300);
      ok(/이름이 겹칩니다: 김가람/.test(await p.locator('#rosterMsg').innerText()) && await p.evaluate(() => State.data.list.length) === 6, '이미 있는 이름은 추가하지 않고 알림');
      // 번호·특성을 고친 직후에 학생을 추가해도 "다른 기기에서 바뀜"으로 잘못 멈추지 않음
      const num = p.locator('#rosterList .srow').nth(1).locator('input').first(); await num.fill('11'); await num.press('Tab');
      const trait = p.locator('#rosterList textarea').first(); await trait.fill('책 읽기를 좋아함 '); await trait.press('Tab');
      await p.fill('#addNames', '전입생'); await p.click('#btnAdd'); await t.idle(); await p.waitForFunction(() => State.data.list.length === 7, null, { timeout: 8000 }).catch(() => {});
      ok(await p.evaluate(() => State.data.list.length) === 7 && /1명을 추가했습니다/.test(await t.toast()) && t.f.grid('학생명단', 5, 3)[3][0] === 11, '자기가 방금 고친 번호·특성 때문에 멈추지 않고 한 번에 추가됨', await t.toast());
      // 항목을 고친 뒤 아직 체크 시트에 반영하지 않은 상태에서는 명단 편집을 막음
      await t.close();
      const t2 = await setup({ dismiss: m => /체크 시트에 반영할까요/.test(m) }), q = t2.p;
      await t2.go('config'); await q.evaluate(async () => { CF.rows[0][3] = '글쓴이의 의견과 이유를 정확히 파악하고 자신의 생각을 이유와 함께 말함.'; cfTouch(); await saveConfig(); }); await t2.idle();
      await t2.go('roster'); await q.fill('#addNames', '전입생'); await q.click('#btnAdd'); await wait(300);
      ok(/아직 체크 시트에 반영하지 않았습니다/.test(await q.locator('#rosterMsg').innerText()) && await q.evaluate(() => State.data.list.length) === 6, '반영 전에는 학생 추가를 막고 이유를 알림', await q.locator('#rosterMsg').innerText());
      ok(!t2.errs.length, '콘솔 오류 없음', t2.errs); await t2.close(); total += fails(); }
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n전 과정 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
