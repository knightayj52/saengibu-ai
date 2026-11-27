// web 1.4 회귀 테스트 — 문서에서 가져오기(기준안·평가지 → 수업 활동, 긴 문서 나눠 읽기, 여러 파일, 성취기준 코드로 기존 항목 찾기)와 수업 장면 나누기
// 실행: node tests/app/import.test.cjs
const { setup, generate, stop, makeChecker, NAMES } = require('./harness.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const isImport = pr => /사무 보조원/.test(pr);
const cfg = f => f.grid('교과평가설정', 30, 7).slice(3).filter(r => r[2] || r[3]);
(async () => {
  let total = 0;
  try {
    { const { ok, fails } = makeChecker('장면 나누기·토막 내기·합치기 (함수)');
      const t = await setup({ check: false }), { p } = t;
      const r = await p.evaluate(() => {
        const L = '▪ 여러 지역의 문제에 대해 살펴봄. 우리 지역에서 해결해야 하는 문제를 조사하여 친구들과 함께 해결하고 싶은 문제를 한 가지 정함. 문제를 해결하기 위한 방안을 생각해서 실천해 본 후에 느낀 점을 말함.\n⇒(활동 보고서) 우리 지역의 문제를 조사해서 문제의 원인을 파악하고 합리적인 해결 방안을 제시한 후에 실천하는 과정 모두를 평가함. 생각한 해결 방안을 실제로 실천에 옮기는 과정을 관찰하여 평가에 반영함.\n1. 우리 지역의 문제를 조사해서 한 가지를 선택해 봅시다.\n② 길이 3.5 cm인 선분을 그려 봅시다.';
        const sc = lessonScenes(L), picks = [...Array(24)].map((_, i) => scenePick(sc.length, i).join('')), use = {}; picks.forEach(x => x.split('').forEach(c => { use[c] = (use[c] || 0) + 1; }));
        const big = [...Array(40)].map((_, i) => `국어 수행평가 기준안 ${i}\n| 단원명 | ${i}단원 ` + '가'.repeat(900) + ` |\n| 성취기준 | [4국0${i % 9}-0${i % 5}] 글을 읽는다. |\n평가지 ${i} 문항을 풀어 봅시다.`).join('\n'), ch = importChunks(big);
        const table = ['| 과목 | 성취기준 | 상 | 중 | 하 |', '| --- | --- | --- | --- | --- |'].concat([...Array(300)].map((_, i) => `| 국어 | [4국01-0${i % 9}] ${'나'.repeat(150)} | 상${i} | 중${i} | 하${i} |`)).join('\n'), ch2 = importChunks(table);
        return { sc, one: lessonScenes('2. 지역문제를 해결하고 지역을 알리는 노력 - 우리 지역의 문제를 조사하고 해결하기'),
          paren: lessonScenes('1. 비교하며 읽어요 (이야기를 듣고 경험을 떠올리며 자신의 생각을 말해 봄. 다른 의견이 담긴 글을 읽고 글쓴이의 의견을 비교하며 평가함. 글쓴이에 대한 자신의 의견을 친구들과 나누며 서로의 의견을 평가함)'), kinds: new Set(picks).size, use: Object.values(use), adj: picks.filter((x, i) => i && x === picks[i - 1]).length, two: [0, 1, 2, 3].map(i => scenePick(2, i).join('')),
          ch: ch.length, chMax: Math.max(...ch.map(c => c.length)), chHead: ch.every(c => /^국어 수행평가 기준안/.test(c)), chAll: ch.join('\n') === big, small: importChunks('짧은 문서').length,
          ch2: ch2.length, ch2Head: ch2.every(c => c.startsWith('| 과목 | 성취기준')), ch2Max: Math.max(...ch2.map(c => c.length)), ch2Rows: ch2.join('\n').split('\n').filter(l => /^\| 국어/.test(l)).length,
          codes: critCodes('[4사09-01] 생활 주변에서\n[4사 09-02] 다른 것').join(), key: [codeKey(['사회', '', '[4사09-01] 생활']), codeKey(['사회', '', '코드 없음'])],
          union: unionLines('가나다라.\n마바사', '가나 다라.\n새로운 줄\n마바사\n또 새 줄'),
          adv: finalCheck('원인을 올바르게 파악함. 방안을 올바르게 제안함. 모습을 올바르게 도출함.', []), adv2: finalCheck('원인을 올바르게 파악함. 방안을 바르게 제안함. 친구에게 설명함. 친구에게 물음. 친구에게 알림.', []),
          lead: evidenceFlags('도시에서의 삶의 모습을 이끌어 냄. 모둠을 이끌며 면밀히 조사함.', { kind: 'subject', items: [{ domain: '', criteria: '도시의 특징을 조사한다.', lesson: '', memo: '' }], trait: '' }).map(f => f.words.join()) };
      });
      ok(r.sc.length === 5 && !r.sc.some(s => /평가함|평가에 반영/.test(s)) && r.sc[3] === '우리 지역의 문제를 조사해서 한 가지를 선택해 봅시다.' && r.sc[4] === '길이 3.5 cm인 선분을 그려 봅시다.', '수업 활동을 장면으로 나눔: 문장·줄 단위, 글머리·번호는 떼고, 교사의 평가 방법 문장은 뺌 (소수점은 끊지 않음)', r.sc);
      ok(r.one.length === 1, '한 문장짜리 수업 활동은 나누지 않음', r.one);
      ok(r.paren.length === 3 && r.paren[0] === '이야기를 듣고 경험을 떠올리며 자신의 생각을 말해 봄.' && r.paren[2] === '글쓴이에 대한 자신의 의견을 친구들과 나누며 서로의 의견을 평가함', '"단원명 (교수학습 내용)" 꼴: 단원명은 떼고 괄호 안 문장을 장면으로 — 학생이 한 "평가함"은 장면으로 남김', r.paren);
      ok(r.kinds >= 8 && r.adj === 0 && Math.max(...r.use) - Math.min(...r.use) <= 2 && r.two.join() === '0,1,0,1', '24명에게 장면 2개씩: 조합 8가지 이상, 옆 번호와 다르고, 장면이 고르게 쓰임 (장면 2개면 1개씩 번갈아)', r);
      ok(r.ch >= 2 && r.chMax <= 28000 && r.chHead && r.chAll && r.small === 1, '긴 문서: 28,000자 이하 토막으로, 새 기준안이 시작하는 줄에서 끊고, 빠지는 글자 없음 (짧은 문서는 그대로 한 번에)', [r.ch, r.chMax, r.chHead, r.chAll]);
      ok(r.ch2 >= 2 && r.ch2Head && r.ch2Max <= 28000 && r.ch2Rows === 300, '한 토막보다 큰 표: 줄 단위로 나누고 토막마다 표 머리 줄을 되풀이', [r.ch2, r.ch2Head, r.ch2Max, r.ch2Rows]);
      ok(r.codes === '[4사09-01],[4사09-02]' && r.key[0] === '사회|[4사09-01]' && r.key[1] === '', '성취기준 코드 읽기 (띄어쓰기 달라도 같은 코드)', [r.codes, r.key]);
      ok(r.union === '가나다라.\n마바사\n새로운 줄\n또 새 줄', '수업 활동 합치기: 이미 있는 줄(띄어쓰기만 다른 것 포함)은 두고 새 줄만 덧붙임', r.union);
      ok(r.adv.some(x => /같은 꾸밈말 3번: 올바르게/.test(x)) && !r.adv2.some(x => /꾸밈말/.test(x)), '최종 점검: 같은 꾸밈말 3번이면 표시 ("친구에게" 같은 낱말은 세지 않음)', [r.adv, r.adv2]);
      ok(r.lead.length === 1 && /이끌/.test(r.lead[0]) && /면밀/.test(r.lead[0]), '근거 대조: "이끌어 냄"(도출)은 표시하지 않고, "모둠을 이끌며"·"면밀히"는 표시', r.lead);
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('기준안·평가지에서 수업 활동 가져오기 (이미 있는 성취기준은 코드로 찾아 수업 활동만)');
      const doc = ['수학 수행평가 기준안', '| 단원명 | 3. 덧셈과 뺄셈 |', '| 성취기준 | [4수01-05] 받아올림이 있는  덧셈을 한다 |',
        '| 수업·평가 주안점 | ▪ 수 모형으로 받아올림을 알아봄. 생활 속 덧셈 문제를 만들어 짝과 바꾸어 풂. ⇒(서술형) 계산 과정을 평가함. |', '수행평가 수학', '1 세로셈으로 계산해 봅시다.',
        '국어 수행평가 기준안', '| 성취기준 | [4국02-04] 글에 나타난 사실과 의견을 구분한다. |', '| 수업·평가 주안점 | 다른 의견이 담긴 글을 읽고 글쓴이의 의견을 비교하며 친구들과 나눔 |', '글쓴이의 의견을 찾아 써 봅시다.',
        '사회 수행평가 기준안', '| 영역 | 정치 |', '| 성취기준 | [4사09-01] 생활 주변에서 찾을 수 있는 여러 가지 문제를 파악한다. |', '| 상 | 문제의 원인을 올바르게 파악하여 해결 방안을 제안한다. |', '| 중 | 문제의 원인을 파악하여 해결 방안을 제안한다. |', '| 하 | 문제의 원인을 생각해서 실천 방안을 제안할 수 있다. |',
        '| 수업·평가 주안점 | 여러 지역의 문제에 대해 살펴봄. |', '선택한 문제의 발생 원인을 조사해 봅시다.'].join('\n');
      const answer = JSON.stringify([
        { subject: '수학', domain: '', criteria: '[4수01-05] 받아올림이 있는  덧셈을 한다', high: '', mid: '', low: '', lesson: '수 모형으로 받아올림을 알아봄.\n생활 속 덧셈 문제를 만들어 짝과 바꾸어 풂.\n세로셈으로 계산해 봅시다.' },
        { subject: '국어', domain: '', criteria: '[4국02-04] 글에 나타난 사실과 의견을 구분한다.', high: '', mid: '', low: '', lesson: '다른 의견이 담긴 글을 읽고 글쓴이의 의견을 비교하며 친구들과 나눔\n글쓴이의 의견을 찾아 써 봅시다.' },
        { subject: '사회', domain: '정치', criteria: '[4사09-01] 생활 주변에서 찾을 수 있는 여러 가지 문제를 파악한다.', high: '문제의 원인을 올바르게 파악하여 해결 방안을 제안한다.', mid: '문제의 원인을 파악하여 해결 방안을 제안한다.', low: '문제의 원인을 생각해서 실천 방안을 제안할 수 있다.', lesson: '여러 지역의 문제에 대해 살펴봄.\n선택한 문제의 발생 원인을 조사해 봅시다.' }]);
      const t = await setup({ reply: pr => isImport(pr) ? answer : '모둠 활동에서 친구의 의견을 듣고 자신의 생각을 말함.' }), { p, f } = t;
      const before = cfg(f).map(r => r.join('|')), checksBefore = JSON.stringify(f.grid('교과평가체크', 12, 10));
      await t.go('config'); await p.locator('#cfImport summary').click().catch(() => {});
      await p.locator('#cfImport textarea').fill(doc); await p.locator('#cfImport button', { hasText: 'AI로 정리하기' }).click();
      await p.waitForSelector('#cfPreview', { timeout: 20000 }); await t.idle();
      const sent = t.gem.calls.filter(isImport);
      ok(sent.length === 1 && /수업·평가 주안점/.test(sent[0]) && /평가지·활동지/.test(sent[0]) && /평가에 반영함/.test(sent[0]), 'AI에게 기준안의 "수업·평가 주안점"과 평가지 문항을 수업 활동으로 읽고, 평가 방법 문장은 빼라고 안내');
      const cards = await p.locator('#cfPreview .cfpv').evaluateAll(els => els.map(e => ({ on: e.querySelector('input').checked, text: e.innerText.replace(/\s+/g, ' ') })));
      ok(cards.length === 3 && cards.every(c => c.on), '미리보기 3줄이 모두 체크된 채로 나옴', cards.map(c => [c.on, c.text.slice(0, 40)]));
      ok(/수업 활동만 새로 채움/.test(cards[0].text) && !/기존과 내용이 다름/.test(cards[0].text), '수학: 성취기준 문장의 마침표·띄어쓰기가 달라도 코드([4수01-05])로 기존 항목을 찾아 "수업 활동만 새로 채움"', cards[0].text.slice(-120));
      ok(/수업 활동에 새 줄을 덧붙임/.test(cards[1].text), '국어: 수업 활동이 이미 적혀 있으면 "새 줄을 덧붙임"', cards[1].text.slice(-120));
      ok(!/이미 있음/.test(cards[2].text), '사회: 없던 성취기준은 새 항목');
      await p.locator('#cfPreview button', { hasText: /선택한 3줄 추가/ }).click(); await wait(200);
      const rows = await p.evaluate(() => CF.rows.map(r => r.slice()));
      const math = rows.find(r => r[0] === '수학'), kor = rows.find(r => r[0] === '국어'), soc = rows.find(r => r[0] === '사회');
      ok(math[2] === '[4수01-05] 받아올림이 있는 덧셈을 한다.' && math[3] === '받아올림이 있는 덧셈을 계산하고 과정을 설명함.' && math[6] === '수 모형으로 받아올림을 알아봄.\n생활 속 덧셈 문제를 만들어 짝과 바꾸어 풂.\n세로셈으로 계산해 봅시다.', '수학: 성취기준·수준 문장은 기존 글자 그대로, 수업 활동만 채워짐', math);
      ok(kor[6] === '다른 의견이 담긴 글을 읽고 글쓴이의 의견을 비교하며 친구들과 나눔\n글쓴이의 의견을 찾아 써 봅시다.', '국어: 적어 둔 수업 활동 뒤에 새 줄만 덧붙음 (같은 줄은 겹치지 않음)', kor[6]);
      ok(rows.length === 3 && soc && soc[1] === '정치' && soc[5] === '문제의 원인을 생각해서 실천 방안을 제안할 수 있다.', '사회: 새 항목으로 추가', soc);
      // 사회는 빼고(체크 시트를 다시 맞추지 않는 경우) 저장 → 수업 활동만 바뀌므로 체크는 그대로
      await p.evaluate(() => { CF.rows = CF.rows.filter(r => r[0] !== '사회'); renderConfig(); }); await p.click('#cfSave'); await t.idle(); await wait(300);
      const after = cfg(f);
      ok(after.length === before.length && after.filter(r => r[0] === '수학').every(r => !r[6] || /세로셈으로 계산해 봅시다/.test(r[6])) && after.some(r => /세로셈으로 계산해 봅시다/.test(r[6])), '저장하면 설정 시트 G열(수업 활동)에 들어감', after.map(r => [r[0], r[3], r[6]]));
      ok(JSON.stringify(f.grid('교과평가체크', 12, 10)) === checksBefore, '수업 활동만 채웠으므로 체크 시트(이미 체크한 수준)는 그대로');
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('64쪽 같은 긴 문서 · 파일 여러 개');
      // 앞쪽 요약 표(성취기준 + 수준)와 뒤쪽 기준안 12장(수업·평가 주안점)이 한 문서에 — 약 7만 자
      const N = 12, crit = i => `[4과${String(i + 1).padStart(2, '0')}-01] 과학 탐구 ${i + 1}번 내용을 설명한다.`;
      const table = ['2026학년도 4학년 2학기 평가 계획', '| 과목 | 성취기준 | 상 | 중 | 하 |'].concat([...Array(N)].map((_, i) => `| 과학 | ${crit(i)} | 탐구 ${i + 1}을 설명함. | 탐구 ${i + 1}을 말함. | 도움을 받아 탐구 ${i + 1}을 말함. |`)).join('\n');
      const page = i => [`과학 수행평가 기준안 ${i + 1}`, `| 성취기준 | ${crit(i)} |`, `| 수업·평가 주안점 | 탐구 ${i + 1}번 실험을 모둠별로 해 봄. |`, `| 예시 답안 | ${'가'.repeat(5200)} |`, `탐구 ${i + 1}번 결과를 그림으로 나타내 봅시다.`].join('\n');
      const doc = table + '\n' + [...Array(N)].map((_, i) => page(i)).join('\n');
      const reply = pr => { if (!isImport(pr)) return '탐구 활동에 참여함.';
        const body = pr.slice(pr.indexOf('[문서')), out = [];
        [...Array(N)].forEach((_, i) => { if (body.includes(`| 과학 | ${crit(i)} |`)) out.push({ subject: '과학', domain: '', criteria: crit(i), high: `탐구 ${i + 1}을 설명함.`, mid: `탐구 ${i + 1}을 말함.`, low: `도움을 받아 탐구 ${i + 1}을 말함.`, lesson: '' });
          if (body.includes(`과학 수행평가 기준안 ${i + 1}\n`)) out.push({ subject: '과학', domain: '', criteria: crit(i), high: '', mid: '', low: '', lesson: `탐구 ${i + 1}번 실험을 모둠별로 해 봄.\n탐구 ${i + 1}번 결과를 그림으로 나타내 봅시다.` }); });
        return JSON.stringify(out); };
      const t = await setup({ reply, check: false }), { p } = t;
      await t.go('config'); await p.evaluate(d => { CF.srcText = d; }, doc);
      const busySeen = []; const iv = setInterval(async () => { try { const b = await p.locator('#busy').innerText(); if (b) busySeen.push(b); } catch (e) {} }, 30);
      await p.evaluate(() => runImport()); await p.waitForSelector('#cfPreview', { timeout: 30000 }); clearInterval(iv);
      const sent = t.gem.calls.filter(isImport), imp = await p.evaluate(() => ({ chunks: CF.imp.chunks, rows: CF.imp.items.map(x => x.row), on: CF.imp.items.filter(x => x.on).length }));
      ok(doc.length > 60000 && sent.length === imp.chunks && imp.chunks >= 3 && sent.every(c => c.length < 34000), `문서 ${Math.round(doc.length / 1000)}천 자를 ${imp.chunks}토막으로 나누어 차례로 읽음 (한 번에 보내는 양은 정해진 크기 이하)`, [sent.length, sent.map(c => c.length)]);
      ok(/토막으로 나눈 것 중 2번째/.test(sent[1]), '토막마다 "몇 번째 토막인지, 이 토막에 있는 것만 정리"하라고 알림');
      ok(imp.rows.length === N && imp.on === N && imp.rows.every((r, i) => r[2] === crit(i) && r[3] === `탐구 ${i + 1}을 설명함.` && r[5] === `도움을 받아 탐구 ${i + 1}을 말함.` && r[6] === `탐구 ${i + 1}번 실험을 모둠별로 해 봄.\n탐구 ${i + 1}번 결과를 그림으로 나타내 봅시다.`),
        `요약 표의 수준 문장과 기준안의 수업 활동이 성취기준별로 하나로 합쳐져 ${N}줄 (겹쳐 생기지 않음)`, imp.rows.slice(0, 2));
      ok(/토막으로 나누어 읽고 하나로 합쳤습니다/.test(await p.locator('#cfPreview').innerText()), '미리보기에 나누어 읽었다는 안내');
      // 파일 여러 개
      await p.evaluate(() => { CF.imp = null; CF.srcText = ''; renderConfig(); }); await p.locator('#cfImport summary').click().catch(() => {});
      await p.locator('#cfImport input[type=file]').setInputFiles([{ name: '평가계획.txt', mimeType: 'text/plain', buffer: Buffer.from(table, 'utf8') }, { name: '기준안.txt', mimeType: 'text/plain', buffer: Buffer.from(page(0) + '\n' + page(1), 'utf8') }]);
      await p.waitForFunction(() => CF.src && /파일 2개/.test(CF.src.name), null, { timeout: 10000 });
      const c0 = t.gem.calls.length; await p.locator('#cfImport button', { hasText: 'AI로 정리하기' }).click(); await p.waitForSelector('#cfPreview', { timeout: 20000 });
      const rows2 = await p.evaluate(() => CF.imp.items.map(x => x.row)), sent2 = t.gem.calls.slice(c0).filter(isImport);
      ok(sent2.length === 1 && /===== 파일: 평가계획\.txt =====/.test(sent2[0]) && /===== 파일: 기준안\.txt =====/.test(sent2[0]) && rows2.length === N && /실험을 모둠별로/.test(rows2[0][6]) && /실험을 모둠별로/.test(rows2[1][6]) && !rows2[2][6], '파일 2개(평가계획 + 기준안)를 한 번에 골라 함께 읽고, 같은 성취기준끼리 합침', [sent2.length, rows2.slice(0, 3).map(r => r[6])]);
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('수업 장면을 학생마다 나누어 주기 (생성)');
      const scenes = ['여러 글을 읽고 사실과 의견을 찾음.', '신문 기사에서 의견을 골라 밑줄을 그음.', '친구의 글에서 사실과 의견을 구분해 봄.', '자신의 의견을 이유와 함께 발표함.'];
      const tsv = ['국어\t읽기\t[4국02-04] 글에 나타난 사실과 의견을 구분한다.\t글쓴이의 의견과 이유를 정확하게 파악함.\t글쓴이의 의견과 이유를 살펴봄.\t글쓴이의 의견을 간단히 말함.\t' + scenes.join(' '),
        '수학\t수와 연산\t[4수01-05] 받아올림이 있는 덧셈을 한다.\t받아올림이 있는 덧셈을 계산하고 과정을 설명함.\t받아올림이 있는 덧셈을 계산함.\t도움을 받아 덧셈의 일부를 계산함.\t수 모형으로 받아올림을 알아봄'].join('\n');
      const t = await setup({ tsv }), { p, f } = t;
      await generate(t);
      const kor = t.gem.calls.filter(c => /글쓴이의 의견/.test(c)), math = t.gem.calls.filter(c => !/글쓴이의 의견/.test(c) && /\[수와 연산\]/.test(c));
      const used = kor.map(c => scenes.map((s, i) => c.includes(s) ? i : '').join(''));
      ok(kor.length === 6 && kor.every(c => /가운데 이 학생의 글에 쓸 장면: /.test(c)) && used.every(u => u.length === 2), '장면이 4개인 성취기준: 학생마다 그 가운데 2개만 받음 (나머지 장면은 AI에게 보내지 않음)', used);
      ok(new Set(used).size >= 4 && used.every((u, i) => !i || u !== used[i - 1]) && scenes.every((s, i) => used.some(u => u.includes(String(i)))), '6명이 받은 장면 조합이 4가지 이상, 옆 번호 학생과 다르고, 모든 장면이 누군가에게 쓰임', used);
      ok(kor.every(c => /그 장면을 글에 반드시 넣되 그 장면만 쓸 것/.test(c) && /같은 꾸밈말\(올바르게·자세히·적극적으로 등\)은 한 글에 한 번만/.test(c)), '프롬프트에 "받은 장면만 쓸 것"과 "같은 꾸밈말은 한 번만" 지시가 들어감');
      ok(math.length === 6 && math.every(c => /이 성취기준으로 한 수업 활동\(반 전체 공통\): 수 모형으로 받아올림을 알아봄/.test(c) && !/이 학생의 글에 쓸 장면/.test(c)), '장면이 하나뿐인 성취기준은 예전처럼 그대로 보냄');
      ok(cfg(f).some(r => r[6] === scenes.join(' ')), '설정 시트의 수업 활동 원문은 그대로 (나누는 것은 AI로 보낼 때만)');
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
  } catch (e) { total++; console.log('\n✗ 테스트 중단: ' + (e.stack || e.message)); }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\n가져오기·수업 장면 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
