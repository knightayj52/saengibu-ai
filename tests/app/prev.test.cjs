// web 1.8 회귀 테스트 — 1학기 글에 이어 쓰기 (창체·행동특성): 나이스 엑셀 불러오기 → 1학기 글은 그대로 두고 남은 분량만큼 덧붙이기
// 실행: node tests/app/prev.test.cjs
const path = require('path');
const { open, setup, stop, makeChecker } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const FX = n => path.join(__dirname, 'fixtures', n);
const S1 = '발표와 질문에 자신 있게 참여하며 친구의 의견을 존중하고 경청하는 태도가 돋보임.';
const ADD = '모둠 토의에서 친구의 말을 끝까지 듣고 생각을 보탬. 맡은 청소 구역을 스스로 정리함.';
const texts = (f, title) => f.grid(title, 20, 8).slice(3).filter(r => r[0]);
(async () => {
  let total = 0;
  try {
    const { ok, fails } = makeChecker('1학기 글에 이어 쓰기');
    const t = await setup({ check: false, reply: pr => /분량 압축/.test(pr) ? '모둠 토의에서 친구의 말을 끝까지 듣고 생각을 보탬.' : /행동특성 선택 항목/.test(pr) ? ADD : '학급 회의에서 의견을 내고 맡은 역할을 실천함.' }), { p, f } = t;
    await t.go('check');
    for (const k of ['activity', 'behavior']) { await p.evaluate(kind => runRebuild(kind, false, '체크 시트를 만들었습니다.'), k); await t.idle(); await p.waitForFunction(kind => State.data.chk[kind] && State.data.chk[kind].aligned, k); }
    await p.evaluate(async () => { Saver.checkedAt = 0; const a = State.data.chk.activity.items, b = State.data.chk.behavior.items;
      State.data.list.forEach((s, si) => { setBool('activity', a[si % 3], si, true); setBool('behavior', b[si], si, true); setBool('behavior', b[si + 10], si, true); }); await Saver.drain(); });
    const toGen = async k => { await t.go('gen'); await p.evaluate(kind => { GEN.kind = kind; renderGen(); }, k); await wait(100); };
    const openPanel = async () => { await p.evaluate(() => { PV.open = true; renderGen(); }); await wait(100); };
    const run = async () => { await p.evaluate(() => { GEN.msg = ''; }); await p.click('#btnGenStart'); await p.waitForFunction(() => !GEN.running && /마쳤|⚠/.test(GEN.msg || ''), null, { timeout: 60000 }); await t.idle(); await wait(200); };
    // ── 행동특성 ──
    await toGen('behavior'); await openPanel();
    await p.setInputFiles('#prevFile', FX('neis-autonomy.xlsx')); await p.waitForSelector('#prevMsg');
    ok(/자율활동 글입니다/.test(await p.locator('#prevMsg').innerText()) && !(await p.evaluate(() => Object.keys(PREV.load().data).length)), '행동특성 탭에 자율·자치 파일을 올리면 받지 않고 알려 줌', await p.locator('#prevMsg').innerText());
    await p.setInputFiles('#prevFile', FX('neis-behavior.xlsx')); await p.waitForFunction(() => /불러왔습니다/.test((document.getElementById('prevMsg') || {}).innerText || ''));
    await p.evaluate(() => PREV._w); const msg = await p.locator('#prevMsg').innerText(), tab = f.grid('1학기기록', 20, 3), store = JSON.stringify(tab), local = await p.evaluate(() => Object.keys(localStorage).filter(k => /prev/.test(k)));
    ok(/행동특성 6명/.test(msg) && /명단에 없는 이름 1명[^:]*: 전학생/.test(msg), '나이스 엑셀에서 성명·글 칸을 찾아 명단의 6명만 불러오고, 명단에 없는 이름은 알려 줌', msg);
    ok(tab[2].join('|') === '영역|이름|1학기 글' && tab.slice(3).filter(r => r[0] === '행동특성' && r[2]).length === 6 && tab[3][1] === '김가람' && !/2023999/.test(store) && !/전학생/.test(store) && !local.length, '시트의 "📎1학기기록" 탭에 영역·이름·글만 저장 — 학생개인번호와 명단에 없는 학생은 저장하지 않고, 브라우저에는 남기지 않음', [tab.slice(2, 5).map(r => r.slice(0, 2)), local]);
    ok(/1명은 남은 분량이 거의 없어/.test(await p.locator('#prevStat').innerText()), '남은 분량이 거의 없는 학생 수를 미리 알려 줌', await p.locator('#prevStat').innerText());
    // [1.8.4] 체크하면서 1학기 글 보기 (학생별 보기 맨 위 / 항목별 보기의 체크 수 창)
    await t.go('check'); await p.click('#modeStudent'); await p.locator('#areaTabs button', { hasText: '행동특성' }).click(); await wait(200);
    ok(/1학기 글/.test(await p.locator('#checkBody .prevpeek summary').innerText()) && (await p.locator('#checkBody .prevpeek').innerText()).indexOf(S1) !== -1, '관찰 체크(학생별): 그 학생의 1학기 글이 체크 항목 위에 보임');
    const like = await p.locator('#checkBody .item').evaluateAll(els => els.filter(e => e.querySelector('.prevlike')).map(e => e.innerText));
    ok(like.length >= 1 && like.length <= 3 && like.every(x => /발표|경청/.test(x)) && like.some(x => /발표와 질문에 자신감 있게 참여하고/.test(x)) && await p.locator('#checkBody .item input:checked').count() === await p.evaluate(() => State.data.chk.behavior.items.filter(x => x.vals[Cur.stu]).length), '1학기 글과 비슷한 문구에만 "1학기에 비슷한 내용 있음" 표시 — 체크는 건드리지 않음', like);
    await p.click('#modeItem'); await wait(200); await p.locator('#tallyBody .tr').nth(2).click(); await wait(150);
    ok(await p.locator('#tally .prevpeek').count() === 1 && /박다온 학생의 1학기 글/.test(await p.locator('#tally .prevpeek summary').innerText()), '관찰 체크(항목별): 체크 수 창에서 이름을 누르면 그 학생의 1학기 글이 보임');
    await p.click('#modeStudent'); await wait(100);
    // 마무리 문장으로 끝나는 1학기 글: 한 명만 바꿔 둠
    await p.evaluate(async s1 => { const o = PREV.load(); o.data.behavior['최라온'].base = Array(6).fill(s1).join(' ') + ' 이러한 노력으로 앞으로도 꾸준한 성장을 이어 갈 것으로 기대됨.'; await PREV.save(o); }, S1);
    await toGen('behavior');
    const c0 = t.gem.calls.length; await run();
    const calls = t.gem.calls.slice(c0).filter(c => /행동특성 선택 항목/.test(c)), br = texts(f, '행동특성결과'), by = nm => (br.find(r => r[0] === nm) || [])[3] || '';
    ok(br.length === 6 && calls.length === 5 && calls.every(c => /이어 붙일 문장만 쓸 것/.test(c) && c.indexOf(S1) === -1 && /그 글은 여기에 보여 주지 않음/.test(c)), '한도에 찬 1명은 AI를 부르지 않고, 나머지 5명은 "이어 붙일 문장만" 지시를 보냄 — 기본 설정에서는 1학기 글을 AI로 보내지 않음', [br.length, calls.length]);
    const full = by('김가람'), tight = by('이나래'), roomy = by('박다온');
    ok(full === Array(13).fill(S1).join(' '), '한도에 찬 학생: 1학기 글 그대로', full.slice(-40));
    ok(tight === Array(12).fill(S1).join(' ') + ' 맡은 일을 끝까지 해냄. 모둠 토의에서 친구의 말을 끝까지 듣고 생각을 보탬.' && Buffer.byteLength(tight) <= 1500, '남은 분량이 적은 학생: 들어가는 문장까지만 덧붙임 (1500 byte 이내)', [tight.slice(-60), Buffer.byteLength(tight)]);
    ok(roomy === Array(6).fill(S1).join(' ') + ' ' + ADD, '넉넉한 학생: 1학기 글은 한 글자도 바뀌지 않고 그 뒤에 2학기 글이 붙음', roomy.slice(-90));
    ok(by('최라온') === Array(6).fill(S1).join(' ') + ' ' + ADD + ' 이러한 노력으로 앞으로도 꾸준한 성장을 이어 갈 것으로 기대됨.', '1학기 글이 "…기대됨"으로 끝나면: 그 마무리 문장은 글 맨 끝으로 가고 2학기 글이 그 앞에 들어감 (문장은 그대로)', by('최라온').slice(-120));
    await t.go('result'); await p.evaluate(() => { RV.kind = 'behavior'; renderResults(); }); await wait(300);
    const cards = await p.locator('#resBody .rcard').evaluateAll(els => els.map(e => ({ name: e.querySelector('.rhead b').innerText, note: (e.querySelector('.prevnote') || {}).innerText || '', tags: [...e.querySelectorAll('.rhead .tag')].map(x => x.innerText), chip: e.querySelector('.bchip').className })));
    const cd = nm => cards.find(c => c.name === nm);
    ok(/1학기 글 그대로입니다/.test(cd('박다온').note) && /새로 덧붙인 글: 모둠 토의에서/.test(cd('박다온').note) && cd('박다온').tags.some(x => /1학기 글 \+ 덧붙임/.test(x)) && /남은 분량이 없어/.test(cd('김가람').note), '결과 카드: 어디까지가 1학기 글이고 무엇을 덧붙였는지 보여 줌', cd('박다온'));
    ok(/마무리 문장\("[^"]*기대됨\."\)만 글 끝으로 옮겼습니다/.test(cd('최라온').note) && /새로 덧붙인 글: 모둠 토의에서[^(]*정리함\. \(/.test(cd('최라온').note), '마무리 문장을 옮긴 글: 카드에 그 사실과 덧붙인 글만 따로 보여 줌', cd('최라온').note);
    ok(cards.every(c => !/bad|long/.test(c.chip) && !c.tags.some(x => /목표보다 김|상한 초과|근거 확인/.test(x))), '1학기 글 때문에 "목표보다 김·근거 확인" 표시가 붙지 않음 (점검은 덧붙인 글만)', cards.map(c => c.tags));
    // 맞춤법 확인도 덧붙인 글만 보냄
    const c1 = t.gem.calls.length; await p.click('#btnSpell'); await p.waitForFunction(() => !SPELL.running, null, { timeout: 30000 }); await t.idle(); await wait(200);
    const sc = t.gem.calls.slice(c1).filter(c => /교정 전문가/.test(c));
    ok(sc.length === 1 && sc[0].indexOf(S1) === -1 && /모둠 토의에서 친구의 말을 끝까지 듣고/.test(sc[0]), '맞춤법 확인: 불러온 1학기 글은 보내지 않고 덧붙인 글만 보냄', sc.length);
    // 1학기 글을 AI에게 보여 주기를 켠 경우에만 전송 (이름은 가림)
    await toGen('behavior'); await openPanel(); await p.evaluate(() => { const o = PREV.load(); o.data.behavior['박다온'].base += ' 김가람과 함께 화단을 가꿈.'; PREV.save(o); });
    await p.locator('#prevSend').check(); await wait(100);
    const prOn = await p.evaluate(() => { const j = collectJobs('behavior', null).jobs.find(x => x.name === '박다온'); return buildPrompt(j, State.basePrompt).prompt; });
    ok(/\[1학기에 이미 기록된 글 — 고치지 말 것\]/.test(prOn) && prOn.indexOf(S1) !== -1 && !/김가람/.test(prOn) && /친구와 함께 화단을 가꿈/.test(prOn), '"1학기 글을 AI에게 보여 주기"를 켜면 그때만 전송하고, 글 속 학생 이름은 가림');
    await p.locator('#prevSend').uncheck(); await wait(100);
    // 새로 쓰기로 바꾸면 불러온 글을 쓰지 않음
    await toGen('behavior'); await openPanel(); await p.click('#prevModeNew'); await wait(100);
    const pr = await p.evaluate(() => { const j = collectJobs('behavior', null).jobs[2]; return buildPrompt(j, State.basePrompt).prompt; });
    ok(!/1학기에 이미 기록된 글/.test(pr), '"새로 쓰기"를 고르면 불러온 글을 보내지 않고 예전처럼 처음부터 씀');
    // ── 창체: 자율·자치 칸의 동아리 글은 따로 ──
    await toGen('activity'); await openPanel();
    await p.setInputFiles('#prevFile', FX('neis-autonomy.xlsx')); await p.waitForFunction(() => /불러왔습니다/.test((document.getElementById('prevMsg') || {}).innerText || ''));
    const am = await p.locator('#prevMsg').innerText(), d = await p.evaluate(() => PREV.load().data);
    ok(/자율활동 6명/.test(am) && /동아리 글 6명분은 떼어/.test(am) && !/보드게임부/.test(d['자율활동']['김가람'].base) && /^\(보드게임부\)/.test(d['동아리활동']['김가람'].base), '자율·자치 파일: "(○○부) …" 동아리 글은 떼어 동아리활동의 1학기 글로 따로 둠', am);
    await run();
    const ar = texts(f, '창체활동결과');
    ok(ar.length === 6 && ar.every(r => r[3] === '학급 규칙 정하기에서 자신의 생각을 말하고 친구 의견을 경청함. 학급 임원 선거에서 공약을 살피고 신중하게 투표함. 학급 회의에서 의견을 내고 맡은 역할을 실천함.'), '자율활동: 1학기 자율 글 뒤에 덧붙임 (동아리 글은 섞이지 않음)', ar[0] && ar[0][3]);
    // 로그아웃하면 불러온 글을 지움
    // 다른 기기에서 열어도 그대로 — 설정(덧붙이기·한도)과 글, 결과 카드의 1학기/덧붙임 구분까지
    await p.evaluate(() => PREV._w);
    const t2 = await open({ fake: f, sheetId: t.id }); await t2.go('result'); await t2.p.evaluate(() => { RV.kind = 'behavior'; renderResults(); }); await wait(300);
    const d2 = await t2.p.evaluate(() => { const o = PREV.load(); return { beh: Object.keys(o.data.behavior || {}).length, auto: Object.keys(o.data['자율활동'] || {}).length, club: Object.keys(o.data['동아리활동'] || {}).length, mode: o.mode.behavior, notes: document.querySelectorAll('#resBody .prevnote').length }; });
    ok(d2.beh === 6 && d2.auto === 6 && d2.club === 6 && d2.mode === 'new' && d2.notes === 5,      /* 한 명은 위에서 불러온 글을 고쳤으므로 결과와 맞지 않아 표시가 없음 */ '다른 기기에서 열어도 불러온 글·설정이 그대로이고, 결과 카드에 1학기 글과 덧붙인 글이 구분되어 보임', d2);
    await t2.close();
    // 예전 판(1.8.0)이 브라우저에 남긴 글은 시트로 옮기고 브라우저에서 지움
    const t3 = await setup({ check: false }); await t3.p.evaluate(() => { localStorage.setItem('sgb_prev_' + State.sheet.id, JSON.stringify({ mode: {}, limit: {}, data: { behavior: { '김가람': { base: '예전에 불러온 글.' } } } })); PREV._c = null; PREV._id = ''; });
    await t3.p.evaluate(async () => { await loadData(); await PREV._w; });
    ok(await t3.p.evaluate(() => !Object.keys(localStorage).some(k => /prev/.test(k)) && PREV.load().data.behavior['김가람'].base === '예전에 불러온 글.') && t3.f.grid('1학기기록', 6, 3)[3][2] === '예전에 불러온 글.', '예전 판이 브라우저에 두었던 글은 시트로 옮기고 브라우저에서는 지움');
    ok(!t3.errs.length, '콘솔 오류 없음(옮기기)', t3.errs); await t3.close();
    ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails();
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n1학기 글 이어 쓰기 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
