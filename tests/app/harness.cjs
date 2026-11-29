// 앱 회귀 테스트 공통 도구: 저장소 폴더를 임시 웹 서버로 띄우고, 가짜 구글(시트·드라이브·로그인)과 가짜 Gemini·가짜 Claude를 붙여 앱을 실제로 조작한다.
// 실제 구글·Gemini·나이스에는 접속하지 않는다.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { Fake } = require('./fake-sheets.cjs');
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
let server = null, base = '', browser = null;

async function start() {
  if (server) return base;
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined, args: JSON.parse(process.env.CHROMIUM_ARGS_JSON || '["--no-sandbox"]'), headless: true });
  return base;
}
async function stop() { if (browser) await browser.close(); if (server) server.close(); browser = server = null; }

// 앱 탭 하나를 연다. opts: fake(공유할 가짜 시트), sheetId(연결할 시트), reply(프롬프트 → 가짜 Gemini 답), w/h(화면 크기)
async function open(opts = {}) {
  await start();
  const f = opts.fake || new Fake(), errs = [], dialogs = [];
  const gem = { calls: [], models: [], fail: null, reply: opts.reply || (() => '모둠 활동에서 친구의 의견을 듣고 자신의 생각을 말함. 맡은 역할을 끝까지 해냄.'), status: 200 };
  const ctx = await browser.newContext({ viewport: { width: opts.w || 1100, height: opts.h || 900 } }), p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push('console: ' + m.text()); });
  p.on('dialog', d => { dialogs.push(d.message()); if (opts.dismiss && opts.dismiss(d.message())) d.dismiss(); else d.accept(); });
  await p.route(/sheets\.googleapis\.com|www\.googleapis\.com/, r => { const q = r.request(); let body = null; try { body = q.postData() ? JSON.parse(q.postData()) : null; } catch (e) {} const res = f.handle(q.method(), q.url(), body); r.fulfill({ status: res.status, contentType: 'application/json', body: JSON.stringify(res.json) }); });
  await p.route(/generativelanguage\.googleapis\.com/, async r => {
    const body = JSON.parse(r.request().postData() || '{}'), prompt = (((body.contents || [])[0] || {}).parts || []).map(x => x.text || '').join(''); gem.calls.push(prompt);
    const model = decodeURIComponent((r.request().url().match(/models\/([^:?]+)/) || [])[1] || ''); gem.models.push(model);
    const fail = gem.fail && gem.fail(model, prompt, gem.calls.length);      // 모델·회차별 오류 흉내: { status, body } 를 돌려주면 그대로 응답
    if (fail) return r.fulfill({ status: fail.status, contentType: 'application/json', body: JSON.stringify(fail.body) });
    if (gem.status !== 200) return r.fulfill({ status: gem.status, contentType: 'application/json', body: JSON.stringify({ error: { message: gem.status === 429 ? 'Quota exceeded (rate limit)' : 'stub ' + gem.status } }) });
    const out = await gem.reply(prompt, gem.calls.length);
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(typeof out === 'string' ? { candidates: [{ content: { parts: [{ text: out }] }, finishReason: 'STOP' }] } : out) });
  });
  // 가짜 Claude: 요청(본문·헤더)을 기록하고, 실제 응답처럼 생각(thinking) 조각 뒤에 글(text) 조각을 돌려준다
  const cl = { calls: [], fail: null, reply: opts.claudeReply || (() => '모둠 활동에서 친구의 의견을 듣고 자신의 생각을 말함. 맡은 역할을 끝까지 해냄.') };
  await p.route(/api\.anthropic\.com/, async r => {
    const q = r.request(), body = JSON.parse(q.postData() || '{}'), c = ((body.messages || [])[0] || {}).content;
    const prompt = typeof c === 'string' ? c : (c || []).map(x => x.text || '').join('');
    cl.calls.push({ prompt, body, headers: q.headers() });
    const fail = cl.fail && cl.fail(body.model, prompt, cl.calls.length);      // { status, body } 를 돌려주면 그대로 응답
    if (fail) return r.fulfill({ status: fail.status, contentType: 'application/json', body: JSON.stringify(fail.body) });
    const out = await cl.reply(prompt, cl.calls.length);
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(typeof out === 'string' ? { type: 'message', role: 'assistant', model: body.model, content: [{ type: 'thinking', thinking: '(생각)', signature: 'x' }, { type: 'text', text: out }], stop_reason: 'end_turn' } : out) });
  });
  // 가짜 구글 로그인: 로그인 화면으로 가면 곧바로 새 토큰을 들고 앱으로 되돌려 보낸다 (로그인 갱신 흐름 재현)
  let logins = 0;
  await p.route(/accounts\.google\.com/, r => { const u = new URL(r.request().url()); logins++; r.fulfill({ status: 302, headers: { location: `${base}#access_token=T${logins}&token_type=Bearer&expires_in=3600&scope=${encodeURIComponent('https://www.googleapis.com/auth/drive.file')}&state=${u.searchParams.get('state')}` }, body: '' }); });
  await p.route(/apis\.google\.com|gstatic\.com|fonts\.googleapis\.com/, r => r.abort());
  await p.goto(base);
  await p.evaluate(o => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('sgb_token', 'T0'); localStorage.setItem('sgb_tokenExp', String(Date.now() + 3500000)); localStorage.setItem('sgb_wasIn', '1'); if (o.sheetId) localStorage.setItem('sgb_sheetId', o.sheetId); localStorage.setItem('sgb_geminiKey', 'AIzaTEST'); }, { sheetId: opts.sheetId || '' });
  await p.goto(base); await ready(p);
  const t = { p, f, errs, dialogs, gem, cl, logins: () => logins,
    idle: () => p.waitForFunction(() => document.getElementById('busy').hidden),
    view: () => p.evaluate(() => State.view),
    toast: () => p.locator('#toast').innerText(),
    go: async v => { await p.click(`#nav button[data-view=${v}]`); await p.waitForSelector(`#v-${v}:not([hidden])`); await p.waitForFunction(() => document.getElementById('busy').hidden); },
    grid: (title, rows, cols) => f.grid(title, rows, cols),
    close: () => ctx.close() };
  await p.evaluate(() => { GEN.wait = async () => {}; });      // 호출 사이 대기(7초 등)를 건너뜀
  return t;
}
const ready = p => p.waitForFunction(() => { const l = document.getElementById('v-loading'); return (!l || l.hidden) && typeof State !== 'undefined' && !!State.view && State.view !== 'loading'; }, null, { timeout: 20000 });

const TSV = ['국어\t읽기\t[4국02-04] 글에 나타난 사실과 의견을 구분한다.\t글쓴이의 의견과 이유를 정확하게 파악하고 자신의 생각을 이유와 함께 말함.\t글쓴이의 의견과 이유를 살펴보고 자신의 생각을 말함.\t글쓴이의 의견에 대한 자신의 생각을 간단히 말함.\t다른 의견이 담긴 글을 읽고 글쓴이의 의견을 비교하며 친구들과 나눔',
  '수학\t수와 연산\t[4수01-05] 받아올림이 있는 덧셈을 한다.\t받아올림이 있는 덧셈을 계산하고 과정을 설명함.\t받아올림이 있는 덧셈을 계산함.\t도움을 받아 덧셈의 일부를 계산함.\t'].join('\n');
const NAMES = ['김가람', '이나래', '박다온', '최라온', '정마루', '한바다'];

// 처음 쓰는 교사의 준비 과정을 화면으로 그대로 밟는다: 새 시트 → 학생 추가 → 교과 항목 붙여넣기·저장 → 체크 시트 만들기 → 수준 체크
// 수준은 (학생 번호 + 성취기준 번호) % 3 → 상·중·하 로 돌려 가며 준다.
async function setup(opts = {}) {
  const t = await open(opts), { p } = t;
  await p.click('#btnCreate'); await t.idle(); await p.waitForSelector('#v-home:not([hidden])');
  await t.go('roster'); await p.fill('#addNames', (opts.names || NAMES).join('\n')); await p.click('#btnAdd'); await t.idle(); await p.waitForFunction(n => State.data && State.data.list.length === n, (opts.names || NAMES).length);
  await t.go('config');
  const det = p.locator('#v-config details', { hasText: '칸 순서가 맞는 표' }); await det.locator('summary').click(); await det.locator('textarea').fill(opts.tsv || TSV);
  await p.locator('#v-config button', { hasText: '붙여넣은 내용 추가' }).click(); await p.click('#cfSave'); await t.idle();
  await p.waitForFunction(() => State.data && State.data.chk.subject && State.data.chk.subject.aligned && !State.data.chk.subject.stale);
  if (opts.check !== false) await p.evaluate(async () => { const c = State.data.chk.subject; c.groups.forEach((g, gi) => { State.data.list.forEach((s, si) => setLevel(g, si, ['상', '중', '하'][(si + gi) % 3])); }); await Saver.drain(); });
  t.id = t.f.first().id;
  return t;
}
async function generate(t) {
  await t.go('gen'); await t.p.click('#btnGenStart');
  await t.p.waitForFunction(() => !GEN.running && (GEN.log.length > 0 || /⚠|마쳤|중지|멈췄/.test(GEN.msg || '')), null, { timeout: 120000 });
  await t.idle(); await t.p.waitForFunction(() => State.simShown || !GEN.log.some(x => x.ok), null, { timeout: 10000 }).catch(() => {});   // 끝난 뒤 결과 다시 읽기·유사도 표시까지
}
// 체크 시트에서 한 수준 행의 학생별 값 { 이름: true/false } — title 일부, 과목, 수준, 같은 과목 안 몇 번째 기준(0부터)
function levelRow(f, subject, level, nth = 0) {
  const g = f.grid('교과평가체크', 80, 40), names = g[2].map(x => String(x).split('\n')[0]); let seen = -1;
  for (let r = 3; r < g.length; r++) if (g[r][0] === subject && g[r][3] === level) { seen++; if (seen === nth) { const o = {}; names.forEach((nm, c) => { if (c >= 4 && nm) o[nm] = g[r][c] === true; }); return o; } }
  return null;
}
function makeChecker(name) {
  let fail = 0; console.log('\n■ ' + name);
  const ok = (cond, msg, extra) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg + (extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 600) : '')); } };
  return { ok, fails: () => fail };
}
// Google이 한도 초과(429) 때 돌려주는 응답 모양 — kind: 'day' | 'minute', limit: 한도 값
const quota429 = (kind, limit, model, retry) => ({ status: 429, body: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: `You exceeded your current quota, please check your plan and billing details. * Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: ${limit}, model: ${model}`,
  details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests', quotaId: kind === 'day' ? 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' : 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier', quotaDimensions: { location: 'global', model }, quotaValue: String(limit) }] },
    { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: (retry || 21) + 's' }] } } });
module.exports = { open, setup, generate, start, stop, levelRow, makeChecker, Fake, NAMES, TSV, ready, quota429 };
