// web 1.1 신뢰성 회귀 테스트 — "다른 학생 칸에 저장", "조용히 사라짐", "엉뚱한 글이 완료로 저장"이 다시 생기지 않는지 확인
// 실행: node tests/app/reliability.test.cjs
const { open, setup, generate, stop, levelRow, makeChecker, ready } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
let total = 0;
const errsOf = (...ts) => ts.flatMap(t => t.errs);
// 로그인 갱신(가짜 구글 → 앱으로 되돌아옴)이 끝나 앱이 다시 뜰 때까지 기다림
async function back(t, n) { for (let i = 0; i < 100 && t.logins() < n; i++) await wait(100); await wait(300); await t.p.waitForLoadState('load').catch(() => {}); await ready(t.p).catch(() => {}); }

async function staleTabCheck() {                  // 다른 기기에서 학생을 지운 뒤, 열려 있던 화면에서 체크
  const { ok, fails } = makeChecker('낡은 화면에서 체크 → 다른 학생 칸에 저장되지 않음');
  const t1 = await setup(); await t1.go('check');
  const t2 = await open({ fake: t1.f, sheetId: t1.id }); await t2.go('roster');
  await t2.p.locator('#rosterList .srow').nth(2).locator('.xbtn').click(); await t2.idle(); await t2.p.waitForFunction(() => State.data.list.length === 5);   // 2번 이나래 삭제
  const before = JSON.stringify(t1.grid('교과평가체크', 20, 12));
  await t1.p.evaluate(() => { Saver.checkedAt -= 60000; });                                   // 마지막 확인 뒤 시간이 흐른 상태
  await t1.p.click('#modeStudent'); await t1.p.selectOption('#stuSel', '2');                   // 낡은 화면의 3번째 = 박다온 (시트에서는 이제 그 열이 최라온)
  ok(/박다온/.test(await t1.p.locator('#stuSel option:checked').innerText()), '낡은 화면은 아직 3번째 학생을 박다온으로 보여 줌');
  await t1.p.locator('#checkBody .crit').first().locator('button').nth(1).click();                 // 상·중·하의 두 번째 = 중
  await t1.p.waitForFunction(() => State.data.list.length === 5, null, { timeout: 8000 }).catch(() => {});
  ok(JSON.stringify(t1.grid('교과평가체크', 20, 12)) === before, '시트의 체크는 한 칸도 바뀌지 않음 (예전에는 최라온 칸에 저장됐음)');
  ok(/저장하지 않았습니다/.test(await t1.toast()), '저장하지 않았다는 안내가 뜸', await t1.toast());
  ok(await t1.p.evaluate(() => State.data.list.map(s => s.name).join()) === '김가람,박다온,최라온,정마루,한바다' && await t1.p.locator('#stuSel option').count() === 5, '화면을 새로 읽어 지금 명단(5명)을 보여 줌');
  ok(await t1.p.evaluate(() => Saver.q.size === 0 && !localStorage.getItem('sgb_pending')), '버린 저장이 대기열·브라우저에 남지 않음');
  // 새로 읽은 뒤에는 정상적으로 저장됨
  await t1.p.evaluate(() => { Saver.checkedAt = 0; }); await t1.p.selectOption('#stuSel', '1'); await t1.p.locator('#checkBody .crit').first().locator('button').nth(1).click(); await t1.p.waitForFunction(() => Saver.q.size === 0 && !Saver.busy); await wait(200);
  { const row = levelRow(t1.f, '국어', '중'); ok(row['박다온'] === true && row['최라온'] === false && row['정마루'] === true, '다시 체크하면 박다온 칸에 저장되고 다른 학생 칸은 그대로', row); }
  ok(!errsOf(t1, t2).length, '콘솔 오류 없음', errsOf(t1, t2)); await t1.close(); await t2.close(); return fails();
}

async function tabBack() {                        // 다른 기기에서 체크한 뒤 이 탭으로 돌아옴
  const { ok, fails } = makeChecker('탭으로 돌아오면 다른 기기의 변경을 다시 읽음');
  const t1 = await setup(); await t1.go('check');
  const t2 = await open({ fake: t1.f, sheetId: t1.id }); await t2.go('check');
  await t2.p.evaluate(async () => { const g = State.data.chk.subject.groups[0]; State.data.list.forEach((s, si) => setLevel(g, si, '하')); await Saver.drain(); });
  ok(await t1.p.evaluate(() => levelOf(State.data.chk.subject.groups[0], 0)) === '상', '돌아오기 전: 이 탭은 예전 값(상)을 보고 있음');
  await t1.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await t1.p.waitForFunction(() => levelOf(State.data.chk.subject.groups[0], 0) === '하', null, { timeout: 8000 }).catch(() => {});
  ok(await t1.p.evaluate(() => levelOf(State.data.chk.subject.groups[0], 0)) === '하' && /다시 읽었습니다/.test(await t1.toast()), '돌아오면 새 값(하)으로 바뀌고 안내가 뜸', await t1.toast());
  // 메모를 쓰던 중이면 새로 그리지 않음 (쓰던 글 보호)
  const t3 = await open({ fake: t1.f, sheetId: t1.id }); await t3.go('roster');
  await t3.p.locator('#rosterList textarea').first().fill('쓰는 중인 특성');
  await t2.p.evaluate(async () => { const g = State.data.chk.subject.groups[0]; setLevel(g, 0, '중'); await Saver.drain(); });
  await t3.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await wait(600);
  ok(await t3.p.locator('#rosterList textarea').first().inputValue() === '쓰는 중인 특성', '글을 입력하던 칸은 지워지지 않음');
  ok(!errsOf(t1, t2, t3).length, '콘솔 오류 없음', errsOf(t1, t2, t3)); await t1.close(); await t2.close(); await t3.close(); return fails();
}

async function staleAddStudent() {                // 낡은 화면에서 학생 추가 → 다른 기기의 체크를 덮어쓰지 않음
  const { ok, fails } = makeChecker('낡은 화면에서 학생 추가 → 그 사이의 체크를 덮어쓰지 않음');
  const t1 = await setup(); await t1.go('roster');
  const t2 = await open({ fake: t1.f, sheetId: t1.id }); await t2.go('check');
  await t2.p.evaluate(async () => { const g = State.data.chk.subject.groups[0]; State.data.list.forEach((s, si) => setLevel(g, si, '하')); await Saver.drain(); });
  const all = o => Object.values(o).filter(Boolean).length;
  ok(all(levelRow(t1.f, '국어', '하')) === 6, '다른 기기가 국어를 6명 모두 하로 바꿈');
  await t1.p.fill('#addNames', '전입생'); await t1.p.click('#btnAdd'); await t1.idle(); await wait(300);
  ok(/다시 눌러 주세요/.test(await t1.toast()) && await t1.p.evaluate(() => State.data.list.length) === 6, '바로 추가하지 않고, 바뀐 내용을 새로 읽었다고 알림', await t1.toast());
  ok(all(levelRow(t1.f, '국어', '하')) === 6 && all(levelRow(t1.f, '국어', '상')) === 0, '다른 기기의 체크가 그대로 있음 (예전에는 옛 체크로 되돌아갔음)');
  ok(await t1.p.inputValue('#addNames') === '전입생', '입력한 이름은 칸에 남아 있음');
  await t1.p.click('#btnAdd'); await t1.idle(); await t1.p.waitForFunction(() => State.data.list.length === 7);
  const row = levelRow(t1.f, '국어', '하');
  ok(all(row) === 6 && row['전입생'] === false && Object.keys(row).length === 7, '다시 누르면 추가되고, 기존 6명의 체크는 보존', row);
  ok(!errsOf(t1, t2).length, '콘솔 오류 없음', errsOf(t1, t2)); await t1.close(); await t2.close(); return fails();
}

async function pendingRestore() {                 // 로그인 갱신 전에 못 보낸 저장: 돌아왔을 때 구조가 그대로면 보내고, 바뀌었으면 버림
  const { ok, fails } = makeChecker('못 보낸 저장은 구조가 그대로일 때만 다시 보냄');
  const t1 = await setup({ check: false }); const f = t1.f, id = t1.id;
  const info = await t1.p.evaluate(() => ({ sig: State.data.sig, range: cellRef('subject', State.data.chk.subject.groups[0].items[0].row, 2) }));   // 3번째 학생(박다온)의 국어 '상' 칸
  await t1.close();
  const reopen = async sig => { const t = await open({ fake: f, sheetId: id });      // 저장 대기분을 브라우저에 남겨 둔 채 다시 열림
    await t.p.evaluate(o => { localStorage.setItem('sgb_pending', JSON.stringify({ id: o.id, items: [[o.range, true, o.sig]] })); }, { id, range: info.range, sig });
    await t.p.reload(); await ready(t.p); await t.p.waitForFunction(() => !localStorage.getItem('sgb_pending') && !Saver.busy, null, { timeout: 10000 }).catch(() => {}); await wait(300); return t; };
  const a = await reopen(info.sig);
  ok(levelRow(f, '국어', '상')['박다온'] === true, '구조가 그대로면 남아 있던 체크를 저장함');
  await a.go('roster'); await a.p.locator('#rosterList .srow').nth(2).locator('.xbtn').click(); await a.idle(); await a.p.waitForFunction(() => State.data.list.length === 5); await a.close();   // 이나래 삭제 → 열이 당겨짐
  const before = JSON.stringify(f.grid('교과평가체크', 20, 12));
  const b = await reopen(info.sig);                                                   // 예전 구조에서 만든 저장
  ok(JSON.stringify(f.grid('교과평가체크', 20, 12)) === before, '그 사이 명단이 바뀌었으면 옛 좌표로 쓰지 않음 (예전에는 다른 학생 칸에 들어갔음)');
  ok(/저장하지 않았습니다/.test(await b.toast()) && await b.p.evaluate(() => !localStorage.getItem('sgb_pending')), '버렸다고 알리고 대기분을 비움', await b.toast());
  ok(!errsOf(a, b).length, '콘솔 오류 없음', errsOf(a, b)); await b.close(); return fails();
}

async function duplicateNames() {                 // 구글 시트에서 직접 같은 이름을 넣은 경우
  const { ok, fails } = makeChecker('같은 이름이 둘이면 체크·생성을 막음');
  const t = await setup({ names: ['김민준', '이나래', '박다온'] }), { p, f } = t, b = f.first();
  f.write(b, "'👥학생명단'!B6", [['김민준']]);
  const s = b.sheets.find(x => x.title.includes('교과평가체크')); for (const k in s.cells) { const v = s.cells[k]; if (v && v.f && v.f.includes('박다온')) s.cells[k] = { f: v.f.replace('박다온', '김민준') }; }
  await t.go('home'); await p.click('#btnReload'); await t.idle(); await p.waitForFunction(() => State.data && State.data.dup.length === 1);
  await p.waitForFunction(() => !document.getElementById('homeWarn').hidden); ok(/같은 이름이 있습니다: 김민준/.test(await p.locator('#homeWarn').innerText()), '홈에 경고가 뜸');
  await t.go('check'); ok(/같은 이름이 있습니다: 김민준/.test(await p.locator('#checkBody').innerText()) && await p.locator('#checkBody .crit').count() === 0, '체크 화면: 이유를 알리고 입력을 막음');
  await t.go('gen');
  ok(await p.locator('#btnGenStart').isDisabled() && /같은 이름이 있습니다\(김민준\)/.test(await p.locator('#genSummary').innerText()), '생성 화면: [생성 시작]이 꺼져 있고 이유를 알림', await p.locator('#genSummary').innerText());
  await p.evaluate(() => runGeneration({ kind: 'subject', subject: '', names: null })); await p.waitForFunction(() => !GEN.running, null, { timeout: 15000 });
  ok(/같은 이름이 있습니다\(김민준\)/.test(await p.evaluate(() => GEN.msg)) && t.gem.calls.length === 0, '(이어 생성 등으로) 생성이 불려도 시작하지 않음 — AI 호출 0회', await p.evaluate(() => GEN.msg));
  await t.go('roster'); ok(/같은 이름이 있습니다: 김민준/.test(await p.locator('#rosterMsg').innerText()), '학생명단 화면에도 안내');
  const nameBox = p.locator('#rosterList .srow').nth(3).locator('input').nth(1); await nameBox.fill('김민준B'); await nameBox.press('Tab'); await t.idle(); await p.waitForFunction(() => State.data.dup.length === 0, null, { timeout: 8000 }).catch(() => {});
  ok(await p.evaluate(() => State.data.list.map(s => s.name).join()) === '김민준,이나래,김민준B' && await p.evaluate(() => State.data.dup.length) === 0, '이름을 고치면 풀림');
  const jobs = await p.evaluate(() => collectJobs('subject', null, '').jobs.map(j => j.name + '·' + j.group + '[' + j.items.map(i => i.level).join() + ']'));
  ok(jobs.length === 6 && jobs.every(j => /\[[상중하]\]$/.test(j)), '이제 학생마다 따로 작업이 만들어짐 (한 문장에 두 학생 수준이 섞이지 않음)', jobs);
  ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); return fails();
}

async function expiredLoginKeepsEdits() {         // 로그인이 만료된 뒤 [저장] → 고치던 글이 사라지지 않음
  const { ok, fails } = makeChecker('로그인 만료 뒤에도 저장 전 수정이 남음');
  const t = await setup({ reply: () => '글쓴이의 의견을 파악하고 자신의 생각을 말함.' }), { p, f } = t;
  await generate(t); await p.click('#btnToResult'); await p.waitForSelector('#v-result:not([hidden])'); await t.idle();
  const ta = p.locator('#resBody .rcard textarea'); await ta.nth(0).fill('선생님이 직접 고친 첫 문장임.'); await ta.nth(1).fill('선생님이 직접 고친 둘째 문장임.');
  f.failNext = () => { f.failNext = null; return { status: 401, json: { error: { message: 'Invalid Credentials' } } }; };
  await p.locator('#resBody .rcard').nth(0).locator('button', { hasText: /^저장$/ }).click();
  await back(t, 1); await p.waitForFunction(() => State.view === 'result' && document.querySelectorAll('#resBody .rcard textarea').length > 0 && Object.keys(RV.draft).length === 2, null, { timeout: 20000 }).catch(() => {});
  ok(t.logins() === 1, '로그인 화면을 한 번 다녀옴 (자동 갱신)');
  const vals = await p.locator('#resBody .rcard textarea').evaluateAll(els => els.map(e => e.value));
  ok(vals.includes('선생님이 직접 고친 첫 문장임.') && vals.includes('선생님이 직접 고친 둘째 문장임.'), '돌아온 화면에 고치던 두 문장이 그대로 있음 (예전에는 원래 문장으로 돌아갔음)', vals.slice(0, 3));
  ok(/되살렸/.test(await t.toast()), '되살렸다는 안내', await t.toast());
  await p.locator('#resBody .rcard.dirty').first().locator('button', { hasText: /^저장$/ }).click(); await p.waitForFunction(() => Object.keys(RV.draft).length === 1, null, { timeout: 8000 }).catch(() => {});
  const saved = f.grid('교과평가결과', 20, 3).map(r => r[2]);
  ok(saved.includes('선생님이 직접 고친 첫 문장임.') || saved.includes('선생님이 직접 고친 둘째 문장임.'), '이어서 [저장]을 누르면 시트에 저장됨');
  // 항목 설정에서 입력하던 내용도
  await p.evaluate(() => { RV.draft = {}; }); await t.go('config');
  const box = p.locator('#cfBody .cfcard').first().locator('textarea').first(); await box.fill('[4국02-04] 고쳐 쓰던 성취기준'); await box.press('Tab');
  f.failNext = () => { f.failNext = null; return { status: 401, json: { error: { message: 'Invalid Credentials' } } }; };
  await p.click('#cfSave');
  await back(t, 2); await p.waitForFunction(() => State.view === 'config' && CF.dirty && document.querySelectorAll('#cfBody .cfcard').length > 0, null, { timeout: 20000 }).catch(() => {});
  ok(t.logins() === 2 && await p.locator('#cfBody .cfcard').first().locator('textarea').first().inputValue() === '[4국02-04] 고쳐 쓰던 성취기준' && await p.locator('#cfSave').isVisible(), '항목 설정: 입력하던 내용과 [저장] 버튼이 그대로 있음');
  ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); return fails();
}

async function levelChangeFlag() {                // 교과: 생성 뒤 수준을 바꾸면 표시
  const { ok, fails } = makeChecker('교과도 "생성 후 체크가 바뀜"을 표시');
  let n = 0; const t = await setup({ reply: () => `글쓴이의 의견을 파악하고 자신의 생각을 말함. 덧셈을 계산함. (${++n})`.replace(/ \(\d+\)$/, '') }), { p, f } = t;
  await generate(t);
  const rows = f.grid('교과평가결과', 20, 8).slice(3).filter(r => r[0]);
  ok(rows.length === 12 && rows.every(r => /^(읽기|수와 연산)=(상|중|하)$/.test(r[7])) && /생성 당시 체크/.test(f.grid('교과평가결과', 3, 8)[2][7]), '결과 시트 H열에 생성 당시 수준이 기록됨', rows[0]);
  await t.go('check'); await p.evaluate(async () => { setLevel(State.data.chk.subject.groups[0], 0, '하'); await Saver.drain(); });   // 김가람 국어: 상 → 하
  await t.go('result');
  const tags = await p.locator('#resBody .rcard').evaluateAll(els => els.map(e => ({ head: e.innerText.split('\n')[0], changed: [...e.querySelectorAll('.tag')].some(x => /생성 후 체크가 바뀜/.test(x.innerText)) })));
  ok(tags.filter(x => x.changed).length === 1, '수준을 바꾼 한 건에만 표시가 붙음', tags.filter(x => x.changed));
  await t.go('gen'); const sum = await p.locator('#genSummary').innerText();
  ok(/이미 완료 12건/.test(sum), '(참고) 생성 화면은 여전히 완료로 세므로, 표시를 보고 재생성해야 함', sum);
  ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); return fails();
}

async function deleteAndEditCriterion() {         // 성취기준 하나를 지우고 옆 기준 문구를 고쳐 저장
  const { ok, fails } = makeChecker('기준 삭제 + 옆 기준 수정 → 지운 기준의 체크가 옮겨 붙지 않음');
  const tsv = ['수학\t수와 연산\t[4수01-03] 세 자리 수의 덧셈\t세 자리 수의 덧셈을 정확하게 계산하고 계산 방법을 설명함.\t세 자리 수의 덧셈을 계산함.\t도움을 받아 세 자리 수의 덧셈을 일부 계산함.\t',
    '수학\t수와 연산\t[4수01-05] 분수의 크기 비교\t분모가 같은 분수의 크기를 비교하고 그 까닭을 설명함.\t분모가 같은 분수의 크기를 비교함.\t그림을 보고 분수의 크기를 일부 비교함.\t'].join('\n');
  for (const mode of ['상 문장만 고침', '상·중·하 문장을 모두 조금씩 고침']) {
    const t = await setup({ tsv, check: false }), { p, f } = t;
    await p.evaluate(async () => { const g = State.data.chk.subject.groups; State.data.list.forEach((s, si) => { setLevel(g[0], si, '하'); setLevel(g[1], si, '상'); }); await Saver.drain(); });   // A(덧셈)=전원 하, B(분수)=전원 상
    await t.go('config');
    await p.evaluate(async all => { CF.rows.splice(0, 1); CF.rows[0][3] = '분모가 같은 분수의 크기를 비교하고 그 까닭을 말로 설명함.'; if (all) { CF.rows[0][4] = '분모가 같은 분수의 크기를 바르게 비교함.'; CF.rows[0][5] = '그림을 보고 분수의 크기를 일부만 비교함.'; } cfTouch(); await saveConfig(); }, mode !== '상 문장만 고침');
    await t.idle(); await p.waitForFunction(() => State.data.chk.subject.groups.length === 1 && !State.data.chk.subject.stale, null, { timeout: 10000 }).catch(() => {});
    const hi = levelRow(f, '수학', '상'), lo = levelRow(f, '수학', '하'), cnt = o => Object.values(o || {}).filter(Boolean).length;
    ok(cnt(hi) === 6 && cnt(lo) === 0, `${mode}: 남은 기준(분수)은 자기 체크(전원 상)를 유지 — 지운 기준(덧셈)의 "하"가 붙지 않음`, { 상: cnt(hi), 하: cnt(lo) });
    ok(t.dialogs.some(d => /예전 기준의 체크를 그대로 이어받습니다/.test(d) && /예전: 분모가 같은 분수/.test(d) && /지금: 분모가 같은 분수/.test(d)), '어느 예전 기준의 체크를 이어받는지 보여 주고 확인받음');
    ok(t.dialogs.some(d => /지워집니다/.test(d)), '지워지는 체크 수를 저장 전에 알림');
    ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close();
  }
  // 기준을 전혀 다른 것으로 바꿔 쓰면 예전 체크를 물려받지 않음
  const t = await setup({ tsv, check: false, dismiss: m => /이어받습니다/.test(m) }), { p, f } = t;      // 교사가 "다른 기준"이라고 [취소]
  await p.evaluate(async () => { const g = State.data.chk.subject.groups; State.data.list.forEach((s, si) => { setLevel(g[0], si, '하'); setLevel(g[1], si, '상'); }); await Saver.drain(); });
  await t.go('config');
  await p.evaluate(async () => { CF.rows[0] = ['수학', '수와 연산', '[4수01-09] 소수의 덧셈', '소수 한 자리 수의 덧셈 원리를 이해하고 계산함.', '소수 한 자리 수의 덧셈을 함.', '모형을 이용해 소수의 덧셈을 일부 해 봄.', '']; cfTouch(); await saveConfig(); });
  await t.idle(); await p.waitForFunction(() => !State.data.chk.subject.stale, null, { timeout: 10000 }).catch(() => {});
  const cnt = o => Object.values(o || {}).filter(Boolean).length;
  ok(cnt(levelRow(f, '수학', '하', 0)) === 0 && cnt(levelRow(f, '수학', '상', 0)) === 0 && cnt(levelRow(f, '수학', '상', 1)) === 6, '다른 기준으로 바꿔 쓴 것이라고 답하면 그 자리는 빈 체크로 시작하고, 손대지 않은 기준은 그대로', { 새기준하: cnt(levelRow(f, '수학', '하', 0)), 분수상: cnt(levelRow(f, '수학', '상', 1)) });
  await t.close(); return fails();
}

async function badAnswers() {                     // AI가 이상한 답을 줄 때
  const { ok, fails } = makeChecker('비정상 AI 답은 "완료"로 저장되지 않음');
  const good = '글쓴이의 의견을 파악하고 자신의 생각을 말함.';
  const seq = [
    { candidates: [{ content: { parts: [{ text: '다른 의견이 담긴 글을 읽고 글쓴이의 의견과 이유를 정확하게 파악하며 친구들과 의견을 나누는 활동에서 근거를 들어' }] }, finishReason: 'MAX_TOKENS' }] }, good,   // 1번: 잘림 → 다시 받음
    '[성취기준 목록]\n1. [읽기] 글쓴이의 의견에 대한 자신의 생각을 간단히 말함.', good,                                                                                                                     // 2번: 지시문 되풀이 → 다시 받음
    { candidates: [{ content: { parts: [{ text: '글쓴이의 의견을 ' }, { text: '살펴보고 자신의 생각을 말함.' }] }, finishReason: 'STOP' }] },                                                                 // 3번: 두 조각
    '받아올림이 있는 덧셈 문제를 풀었음.', '받아올림이 있는 덧셈 문제를 풂.',                                                                                                                             // 4번: 과거형(ㄹ받침) → 문체 교정
    '친구가 어려워할 때 먼저 다가가 도왔음.',                                                                                                                                                             // 5번: 도왔음 → 도움
    '다음은 요청하신 특기사항입니다.\n\n받아올림이 있는 덧셈을 계산합니다.',                                                                                                                               // 6번: 머리말 + 경어체
    '죄송합니다. 원문이 제공되지 않아 작성할 수 없습니다.', "I'm sorry, but I can't help with that."];                                                                                                     // 7번: 두 번 다 거절 → 실패
  const t = await setup({ reply: (pr, i) => i <= seq.length ? seq[i - 1] : good }), { p, f } = t;
  await generate(t);
  const rows = f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]), texts = rows.map(r => r[2]), done = rows.filter(r => /완료/.test(r[4]));
  ok(rows.length === 12 && done.length === 11 && rows.filter(r => /^❌/.test(r[2])).length === 1, '12건 중 거절만 받은 1건은 ❌, 나머지 11건은 완료', rows.map(r => r[4]));
  ok(!done.some(r => /⚠|잘렸|\[성취기준|죄송|sorry|요청하신|풀음|도옴|합니다/.test(r[2])), '완료 문장에 경고문·지시문·거절문·깨진 낱말·경어체가 없음', done.map(r => r[2]).filter(x => /⚠|잘렸|\[성취기준|죄송|sorry|요청하신|풀음|도옴|합니다/.test(x)));
  ok(texts[0] === good && texts[1] === good, '잘린 답·지시문 답은 다시 받아 정상 문장으로 저장');
  ok(texts[2] === '글쓴이의 의견을 살펴보고 자신의 생각을 말함.', '두 조각으로 온 답은 이어 붙임', texts[2]);
  ok(texts[3] === '받아올림이 있는 덧셈 문제를 풂.', '"풀었음"은 앱이 "풀음"으로 바꾸지 않고 AI 교정으로 넘김', texts[3]);
  ok(texts[4] === '친구가 어려워할 때 먼저 다가가 도움.', '"도왔음" → "도움"', texts[4]);
  ok(texts[5] === '받아올림이 있는 덧셈을 계산함.', '머리말 줄은 지우고 경어체는 명사형으로', texts[5]);
  ok(/생기부 문장이 아닌 답/.test(texts[6]), '거절만 받은 건은 이유와 함께 ❌', texts[6]);
  await t.go('neis'); ok(await p.evaluate(() => neisItems().length) === 11, 'NEIS 입력 대상에는 완료 11건만');
  ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close();

  // 계속 실패하면 멈춤
  const t2 = await setup({ reply: () => "I'm sorry, but I can't help with that." }); await generate(t2);
  const r2 = t2.f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]);
  ok(r2.length === 3 && r2.every(r => /^❌/.test(r[2])) && /연속으로 실패해 멈췄습니다/.test(await t2.p.evaluate(() => GEN.msg)) && t2.gem.calls.length === 6, '같은 실패가 3건 이어지면 멈춤 (12건을 모두 실패로 채우지 않음)', { rows: r2.length, calls: t2.gem.calls.length, msg: await t2.p.evaluate(() => GEN.msg) });
  await t2.close();
  const t3 = await setup(); t3.gem.status = 429; await generate(t3);
  const r3 = t3.f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]);
  ok(r3.length === 0 && /기다려도 사용 한도가 풀리지 않습니다/.test(await t3.p.evaluate(() => GEN.msg)), 'API 한도 초과가 기다려도 풀리지 않으면 그 건에서 멈춤 (오류 행을 남기지 않음)', { rows: r3.length, msg: await t3.p.evaluate(() => GEN.msg) });
  t3.gem.status = 200; await t3.p.click('#btnGenStart'); await t3.p.waitForFunction(() => !GEN.running && /마쳤/.test(GEN.msg || ''), null, { timeout: 60000 }).catch(() => {});
  const r4 = t3.f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]);
  ok(r4.length === 12 && r4.every(r => /완료/.test(r[4])), '원인이 풀린 뒤 다시 시작하면 실패 행을 지우고 12건을 모두 완성', r4.map(r => r[4]));
  await t3.close(); return fails();
}

(async () => {
  const only = process.argv[2];
  const tests = { staleTabCheck, tabBack, staleAddStudent, pendingRestore, duplicateNames, expiredLoginKeepsEdits, levelChangeFlag, deleteAndEditCriterion, badAnswers };
  try { for (const [name, fn] of Object.entries(tests)) { if (only && name !== only) continue; total += await fn(); } }
  catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n신뢰성 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
