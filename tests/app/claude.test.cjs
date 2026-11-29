// web 1.5 회귀 테스트 — AI 선택: Gemini 대신 Claude 키로 생성하기
// 실행: node tests/app/claude.test.cjs
const { setup, generate, stop, makeChecker } = require('./harness.cjs');
const rowsOf = f => f.grid('교과평가결과', 20, 6).slice(3).filter(r => r[0]);
const claudeErr = (status, type, message) => ({ status, body: { type: 'error', error: { type, message } } });
// 설정 화면에서 Claude를 고르고 키를 넣어 저장하는 과정을 화면으로 그대로 밟는다
async function useClaude(t, model) {
  const { p } = t;
  await t.go('settings');
  await p.check('input[name="provider"][value="claude"]');
  await p.fill('#fClaudeKey', 'sk-ant-TEST');
  if (model) await p.selectOption('#fClaudeModel', model);
  await p.click('#btnClaudeSave'); await t.idle();
}
(async () => {
  let total = 0;
  try {
    { const { ok, fails } = makeChecker('처음에는 Gemini 그대로 · 설정에서 Claude로 바꾸기');
      const t = await setup(), { p, f } = t;
      await t.go('settings');
      ok(await p.isChecked('input[name="provider"][value="gemini"]') && await p.locator('#cardGemini').isVisible() && await p.locator('#cardGeminiModel').isVisible() && !(await p.locator('#cardClaude').isVisible()), '고르지 않았으면 Gemini — Claude 칸은 보이지 않음');
      await p.check('input[name="provider"][value="claude"]');
      ok(await p.locator('#cardClaude').isVisible() && !(await p.locator('#cardGemini').isVisible()) && !(await p.locator('#cardGeminiModel').isVisible()), 'Claude를 고르면 Claude 키·모델 칸만 보임');
      ok(await p.evaluate(() => !AI.isClaude()), '고르기만 하고 저장하지 않으면 아직 Gemini');
      await p.click('#btnClaudeTest'); 
      ok(/API 키를 먼저 입력/.test(await p.locator('#claudeResult').innerText()) && !t.cl.calls.length, '키 없이 연결 테스트를 누르면 보내지 않고 안내');
      await p.fill('#fClaudeKey', 'sk-ant-TEST'); t.cl.reply = () => '확인';
      await p.click('#btnClaudeTest'); await p.waitForFunction(() => /연결 성공|❌/.test(document.getElementById('claudeResult').textContent));
      const c0 = t.cl.calls[0] || { headers: {}, body: {} };
      ok(/연결 성공 — claude-sonnet-5-5 응답: 확인/.test(await p.locator('#claudeResult').innerText()), '연결 테스트 성공 (생각 조각은 빼고 글만 읽음)', await p.locator('#claudeResult').innerText());
      ok(c0.headers['x-api-key'] === 'sk-ant-TEST' && c0.headers['anthropic-version'] === '2023-06-01' && c0.headers['anthropic-dangerous-direct-browser-access'] === 'true', '요청 헤더: 키 · 버전 · 브라우저 직접 호출 표시', c0.headers);
      ok(c0.body.model === 'claude-sonnet-5-5' && c0.body.max_tokens > 0 && !('temperature' in c0.body) && !('top_p' in c0.body) && !('thinking' in c0.body), '요청 본문: temperature·top_p·thinking을 보내지 않음', Object.keys(c0.body));
      t.cl.reply = undefined; t.cl.reply = () => '모둠 활동에서 친구의 의견을 듣고 자신의 생각을 말함. 맡은 역할을 끝까지 해냄.';
      // [1.6.1] 고르기만 하고 저장하지 않으면 바뀌지 않는다는 것을 알림
      ok(/아직 바뀌지 않았습니다 — 지금 생성에 쓰이는 AI는 Gemini입니다/.test(await p.locator('#providerPending').innerText()), 'Claude를 고르기만 하고 저장 전: "아직 바뀌지 않았습니다 — 지금은 Gemini" 안내', await p.locator('#providerPending').innerText().catch(() => ''));
      await t.go('home'); await new Promise(r => setTimeout(r, 600));
      ok(/저장하지 않아 바뀌지 않았습니다/.test(await t.toast()) && /Gemini · gemini-3\.8-flash/.test(await p.locator('#homeSummary').innerText()), '저장하지 않고 설정을 나가면 한 번 더 알리고, 홈에는 지금 쓰는 AI(Gemini)가 그대로 보임', [await t.toast(), (await p.locator('#homeSummary').innerText()).replace(/\n/g, ' ')]);
      await t.go('settings'); await p.locator('input[name=provider][value=claude]').check(); await p.fill('#fClaudeKey', 'sk-ant-TEST');
      await p.click('#btnClaudeSave'); await t.idle();
      ok(await p.locator('#providerPending').isHidden(), '저장하면 안내가 사라짐');
      ok(await p.evaluate(() => AI.isClaude() && AI.key() === 'sk-ant-TEST' && AI.model() === 'claude-sonnet-5-5' && _getApiTier() === '유료'), '저장하면 Claude로 바뀜 (호출 간격은 유료 기준)');
      ok(f.grid('설정', 22, 3)[19][2] === 'gemini-3.8-flash' && await p.evaluate(() => State.settings.model) === 'gemini-3.8-flash' && await p.evaluate(() => localStorage.getItem('sgb_geminiKey')) === 'AIzaTEST', '시트의 AI 모델 칸과 Gemini 키는 그대로 (v9 시트와 맞음)', f.grid('설정', 22, 3)[19]);
      await t.go('home');
      ok(/사용 중인 AI\s*Claude · claude-sonnet-5-5/.test(await p.locator('#homeSummary').innerText()) && /Claude 키/.test(await p.locator('#homeSummary').innerText()), '홈 요약에 "사용 중인 AI: Claude · 모델"과 Claude 키가 보임', await p.locator('#homeSummary').innerText());
      const before = t.cl.calls.length;
      await generate(t);
      const rows = rowsOf(f);
      ok(rows.length === 12 && rows.every(r => /완료/.test(r[4])), 'Claude로 12건 모두 생성·저장', rows.map(r => r[4]));
      ok(t.gem.calls.length === 0 && t.cl.calls.length - before >= 12 && t.cl.calls.slice(before).every(c => c.body.model === 'claude-sonnet-5-5' && c.headers['x-api-key'] === 'sk-ant-TEST'), 'Gemini로는 한 번도 보내지 않고 모두 Claude로 호출', { gem: t.gem.calls.length, cl: t.cl.calls.length - before });
      ok(/모델 claude-sonnet-5-5 \(Claude\)/.test(await p.locator('#genReady').innerText()) && !/가벼운 모델|무료 키는/.test(await p.locator('#genReady').innerText()), '생성 화면: Claude 모델 표시, 무료 키 안내는 없음', await p.locator('#genReady').innerText());
      // 다시 Gemini로
      await t.go('settings'); await p.check('input[name="provider"][value="gemini"]'); await p.click('#btnKeySave'); await t.idle();
      ok(await p.evaluate(() => !AI.isClaude() && AI.key() === 'AIzaTEST' && AI.model() === 'gemini-3.8-flash' && localStorage.getItem('sgb_claudeKey') === 'sk-ant-TEST'), 'Gemini로 되돌리면 Gemini 키·모델을 쓰고, Claude 키는 남아 있음');
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('Claude 오류: 크레딧 부족·키 오류는 바로 멈춤, 한도·혼잡은 다시 시도');
      const t = await setup(), { p, f } = t;
      await useClaude(t, 'claude-haiku-5-5');
      let left = 4; t.cl.fail = () => left-- > 0 ? null : claudeErr(400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.');
      await generate(t);
      let rows = rowsOf(f); const msg = await p.evaluate(() => GEN.msg);
      ok(rows.length === 4 && rows.every(r => /완료/.test(r[4])), '크레딧이 떨어지기 전 4건만 저장, 오류 행은 남기지 않음', rows.map(r => r[4]));
      ok(t.cl.calls.length === 5 && t.cl.calls.every(c => c.body.model === 'claude-haiku-5-5'), '크레딧 부족은 다시 시도하지 않고 바로 멈춤 (호출 5회 · 고른 모델로)', t.cl.calls.length);
      ok(/Claude API 크레딧이 부족합니다/.test(msg) && /Gemini로 바꾸면/.test(msg) && /남은 항목부터 이어집니다/.test(msg), '크레딧 부족과 이어 만드는 방법을 알림', msg);
      ok(!(await p.locator('#btnLite').count()), 'Gemini용 [가벼운 모델로 바꿔 이어서 생성] 버튼은 나오지 않음');
      // 크레딧을 채운 뒤: 한도(429) 한 번, 혼잡(529) 한 번을 만나도 이어서 완성
      let n = 0; t.cl.fail = () => { n++; return n === 2 ? claudeErr(429, 'rate_limit_error', 'rate limited') : n === 4 ? claudeErr(529, 'overloaded_error', 'Overloaded') : null; };
      await p.evaluate(() => { GEN.msg = ''; }); await generate(t);
      rows = rowsOf(f);
      ok(rows.length === 12 && rows.every(r => /완료/.test(r[4])), '다시 누르면 남은 8건을 이어 만들어 12건 완성 (한도·혼잡은 기다렸다 재시도)', { n: rows.length, st: rows.map(r => r[4]) });
      t.cl.fail = () => claudeErr(401, 'authentication_error', 'invalid x-api-key');
      await t.go('settings'); await p.click('#btnClaudeTest'); await p.waitForFunction(() => /연결 성공|❌/.test(document.getElementById('claudeResult').textContent));
      ok(/❌ API 키 오류 — Claude 키를 다시 확인/.test(await p.locator('#claudeResult').innerText()), '틀린 키는 연결 테스트에서 한글로 안내', await p.locator('#claudeResult').innerText());
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }

    { const { ok, fails } = makeChecker('문서에서 가져오기: PDF·사진을 Claude 형식으로 보냄');
      const t = await setup(), { p } = t;
      await useClaude(t);
      t.cl.reply = () => '```json\n[{"과목":"국어"}]\n```';
      const out = await p.evaluate(async () => { const o = await geminiJson([{ text: '표로 옮겨 주세요' }, { inline_data: { mime_type: 'application/pdf', data: 'UERG' } }, { inline_data: { mime_type: 'image/jpeg', data: 'SlBH' } }]); return { o, arr: parseJsonArray(o.text) }; });
      const c = t.cl.calls[t.cl.calls.length - 1].body.messages[0].content;
      ok(Array.isArray(c) && c[0].type === 'text' && c[1].type === 'document' && c[1].source.media_type === 'application/pdf' && c[1].source.data === 'UERG' && c[2].type === 'image' && c[2].source.media_type === 'image/jpeg' && c[2].source.type === 'base64', 'PDF는 document, 사진은 image 조각으로 변환', c.map(x => x.type));
      ok(out.arr.length === 1 && out.arr[0]['과목'] === '국어' && out.o.truncated === false && t.gem.calls.length === 0, '답(코드블록 표시 포함)을 표로 읽고, Gemini로는 보내지 않음', out);
      t.cl.reply = () => ({ content: [{ type: 'text', text: '[{"과목":"국' }], stop_reason: 'max_tokens' });
      ok(await p.evaluate(async () => (await geminiJson([{ text: 'x' }])).truncated) === true, '길어서 잘린 답은 잘렸다고 표시 (앱이 문서를 나눠 다시 읽음)');
      await t.go('config');
      ok(!t.errs.length, '콘솔 오류 없음', t.errs); await t.close(); total += fails(); }
  } catch (e) { console.error(e); total++; }
  await stop();
  console.log(total ? `\n실패 ${total}건` : '\nClaude 선택 테스트 모두 통과'); process.exit(total ? 1 : 0);
})();
