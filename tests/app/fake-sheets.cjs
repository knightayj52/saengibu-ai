// 생활기록부 AI 도우미 — 앱 회귀 테스트용 가짜 Google Sheets/Drive 서버
// 앱이 실제로 보내는 요청(values:batchGet, values:batchUpdate, :batchUpdate, Drive files)을 받아 메모리 격자에 반영한다.
// 앱의 [새 시트 만들기]로 v9 구조를 앱이 직접 만들게 하므로, 시트 구조를 테스트 쪽에서 따로 흉내 내지 않는다.
const colNum = L => { let n = 0; for (const c of L) n = n * 26 + (c.charCodeAt(0) - 64); return n; };
class Fake {
  constructor() { this.books = {}; this.log = []; this.failNext = null; this.seq = 1; }
  book(id) { const b = this.books[id]; if (!b) throw this.err(404, 'Requested entity was not found.'); return b; }
  err(status, message) { const e = new Error(message); e.status = status; return e; }
  sheetByTitle(b, title) { const s = b.sheets.find(x => x.title === title); if (!s) throw this.err(400, 'Unable to parse range: ' + title); return s; }
  sheetById(b, id) { const s = b.sheets.find(x => x.sheetId === id); if (!s) throw this.err(400, 'No grid with id: ' + id); return s; }
  parseA1(b, a1) {
    let title, ref; const m = a1.match(/^'((?:[^']|'')+)'(?:!(.*))?$/) || a1.match(/^([^!]+)(?:!(.*))?$/);
    title = m[1].replace(/''/g, "'"); ref = m[2] || '';
    const s = this.sheetByTitle(b, title);
    if (!ref) return { s, r1: 1, c1: 1, r2: s.rows, c2: s.cols };
    const mm = ref.match(/^([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/); if (!mm) throw this.err(400, 'Unable to parse range: ' + a1);
    const c1 = colNum(mm[1]), r1 = mm[2] ? +mm[2] : 1, c2 = mm[3] ? colNum(mm[3]) : c1, r2 = mm[3] ? (mm[4] ? +mm[4] : s.rows) : r1;
    if (c2 > s.cols || c1 > s.cols || r1 > s.rows) throw this.err(400, `Range (${a1}) exceeds grid limits. Max rows: ${s.rows}, max columns: ${s.cols}`);
    return { s, r1, c1, r2: Math.min(r2, s.rows), c2 };
  }
  evalCell(s, v) {
    if (v && typeof v === 'object' && v.f) {
      const m = v.f.match(/^="((?:[^"]|"")*)"&CHAR\(10\)&"✓ "&COUNTIF\(([A-Z]+)4:\2,TRUE\)$/);
      if (m) { const c = colNum(m[2]); let n = 0; for (let r = 4; r <= s.rows; r++) if (s.cells[r + ',' + c] === true) n++; return m[1].replace(/""/g, '"') + '\n✓ ' + n; }
      return '#FORMULA ' + v.f;
    }
    return v;
  }
  read(b, a1) {
    const { s, r1, c1, r2, c2 } = this.parseA1(b, a1); const rows = [];
    for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) { const v = this.evalCell(s, s.cells[r + ',' + c]); row.push(v == null ? '' : v); } while (row.length && row[row.length - 1] === '') row.pop(); rows.push(row); }
    while (rows.length && !rows[rows.length - 1].length) rows.pop();
    return { range: a1, majorDimension: 'ROWS', values: rows };
  }
  write(b, a1, values) {
    const { s, r1, c1 } = this.parseA1(b, a1);
    values.forEach((row, i) => row.forEach((v, j) => { const r = r1 + i, c = c1 + j; if (r > s.rows || c > s.cols) throw this.err(400, `Range exceeds grid limits. Max rows: ${s.rows}, max columns: ${s.cols}`); if (v === '' || v == null) delete s.cells[r + ',' + c]; else s.cells[r + ',' + c] = v; }));
  }
  cellVal(cv) { const u = cv && cv.userEnteredValue; if (!u) return undefined; if ('boolValue' in u) return u.boolValue; if ('numberValue' in u) return u.numberValue; if ('formulaValue' in u) return { f: u.formulaValue }; return u.stringValue; }
  shift(s, dim, start, end, del) {       // 행/열 삭제(del) 또는 삽입
    const n = end - start, out = {};
    for (const k in s.cells) { let [r, c] = k.split(',').map(Number); let i = (dim === 'ROWS' ? r : c) - 1;
      if (del) { if (i >= start && i < end) continue; if (i >= end) i -= n; } else if (i >= start) i += n;
      if (dim === 'ROWS') r = i + 1; else c = i + 1; out[r + ',' + c] = s.cells[k]; }
    s.cells = out; if (dim === 'ROWS') s.rows += del ? -n : n; else s.cols += del ? -n : n;
  }
  apply(b, req) {
    const k = Object.keys(req)[0], q = req[k];
    if (k === 'updateCells') {
      const hasVal = /userEnteredValue|\*/.test(q.fields || ''); let s, r0, c0;
      if (q.start) { s = this.sheetById(b, q.start.sheetId); r0 = q.start.rowIndex || 0; c0 = q.start.columnIndex || 0; }
      else { s = this.sheetById(b, q.range.sheetId); r0 = q.range.startRowIndex || 0; c0 = q.range.startColumnIndex || 0;
        if (hasVal && !(q.rows || []).length) { const r9 = q.range.endRowIndex == null ? s.rows : q.range.endRowIndex, c9 = q.range.endColumnIndex == null ? s.cols : q.range.endColumnIndex; for (let r = r0; r < r9; r++) for (let c = c0; c < c9; c++) delete s.cells[(r + 1) + ',' + (c + 1)]; } }
      (q.rows || []).forEach((row, i) => (row.values || []).forEach((cv, j) => { const r = r0 + i + 1, c = c0 + j + 1;
        if (r > s.rows || c > s.cols) throw this.err(400, `Invalid requests: GridCoordinate out of bounds (row ${r}/${s.rows}, col ${c}/${s.cols}) on ${s.title}`);
        if (!hasVal) return; const v = this.cellVal(cv); if (v === undefined || v === '') delete s.cells[r + ',' + c]; else s.cells[r + ',' + c] = v; }));
    } else if (k === 'appendCells') {
      const s = this.sheetById(b, q.sheetId); let last = 0; for (const key in s.cells) last = Math.max(last, +key.split(',')[0]);
      (q.rows || []).forEach((row, i) => { const r = last + 1 + i; if (r > s.rows) s.rows = r; if ((row.values || []).length > s.cols) throw this.err(400, `Invalid requests: appendCells exceeds grid columns (${(row.values || []).length}/${s.cols}) on ${s.title}`); (row.values || []).forEach((cv, j) => { const v = this.cellVal(cv); if (v !== undefined && v !== '') s.cells[r + ',' + (j + 1)] = v; }); });
    } else if (k === 'appendDimension') { const s = this.sheetById(b, q.sheetId); if (q.dimension === 'ROWS') s.rows += q.length; else s.cols += q.length; }
    else if (k === 'deleteDimension') { const s = this.sheetById(b, q.range.sheetId); this.shift(s, q.range.dimension, q.range.startIndex, q.range.endIndex, true); }
    else if (k === 'insertDimension') { const s = this.sheetById(b, q.range.sheetId); this.shift(s, q.range.dimension, q.range.startIndex, q.range.endIndex, false); }
    else if (k === 'addSheet') { const p = q.properties || {}, g = p.gridProperties || {}; if (b.sheets.some(x => x.title === p.title)) throw this.err(400, 'A sheet with the name "' + p.title + '" already exists.');
      const s = { sheetId: p.sheetId != null ? p.sheetId : 900000 + this.seq++, title: p.title, rows: g.rowCount || 1000, cols: g.columnCount || 26, cells: {} }; b.sheets.splice(p.index == null ? b.sheets.length : p.index, 0, s); return { addSheet: { properties: { sheetId: s.sheetId, title: s.title } } }; }
    else if (k === 'deleteSheet') { this.sheetById(b, q.sheetId); b.sheets = b.sheets.filter(x => x.sheetId !== q.sheetId); }
    else if (k === 'duplicateSheet') { const src = this.sheetById(b, q.sourceSheetId); const s = { sheetId: q.newSheetId != null ? q.newSheetId : 900000 + this.seq++, title: q.newSheetName || (src.title + '의 사본'), rows: src.rows, cols: src.cols, cells: Object.assign({}, src.cells) };
      if (b.sheets.some(x => x.title === s.title)) throw this.err(400, 'A sheet with the name "' + s.title + '" already exists.'); b.sheets.splice(q.insertSheetIndex == null ? b.sheets.length : q.insertSheetIndex, 0, s); return { duplicateSheet: { properties: { sheetId: s.sheetId, title: s.title } } }; }
    else if (k === 'updateSheetProperties') { const s = this.sheetById(b, q.properties.sheetId); if (/title/.test(q.fields)) s.title = q.properties.title; const g = q.properties.gridProperties; if (g && /rowCount/.test(q.fields)) s.rows = g.rowCount; if (g && /columnCount/.test(q.fields)) s.cols = g.columnCount; }
    else if (['mergeCells', 'unmergeCells', 'repeatCell', 'setDataValidation', 'updateBorders', 'updateDimensionProperties', 'addConditionalFormatRule', 'autoResizeDimensions'].includes(k)) { /* 서식 — 값에는 영향 없음 */ }
    else throw this.err(400, 'fake: 모르는 요청 ' + k);
    return {};
  }
  meta(b) { return { spreadsheetId: b.id, properties: { title: b.title }, spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/' + b.id, sheets: b.sheets.map((s, i) => ({ properties: { sheetId: s.sheetId, title: s.title, index: i, gridProperties: { rowCount: s.rows, columnCount: s.cols } } })) }; }
  handle(method, url, body) {
    this.log.push(method + ' ' + url.replace(/^https:\/\/[^/]+/, '').slice(0, 140));
    try {
      if (this.failNext) { const f = this.failNext(method, url, body); if (f) return f; }
      const u = new URL(url), path = decodeURIComponent(u.pathname);
      if (u.hostname === 'www.googleapis.com') {
        if (path.endsWith('/about')) return { status: 200, json: { user: { displayName: '테스트 교사', emailAddress: 'teacher@example.com' } } };
        let m;
        if ((m = path.match(/\/drive\/v3\/files\/([^/]+)\/copy$/))) { const src = this.book(m[1]), id = 'COPY' + this.seq++; this.books[id] = { id, title: (body && body.name) || src.title + ' 사본', app: {}, sheets: src.sheets.map(s => Object.assign({}, s, { cells: Object.assign({}, s.cells) })) }; return { status: 200, json: { id, name: this.books[id].title, webViewLink: 'https://docs.google.com/spreadsheets/d/' + id } }; }
        if ((m = path.match(/\/drive\/v3\/files\/([^/]+)$/))) { const b = this.book(m[1]); if (method === 'PATCH') { Object.assign(b.app, (body && body.appProperties) || {}); for (const k in b.app) if (b.app[k] == null) delete b.app[k]; } return { status: 200, json: { id: b.id, appProperties: b.app } }; }
        if (path.endsWith('/drive/v3/files')) return { status: 200, json: { files: Object.values(this.books).filter(b => b.app && b.app.saengibu).map(b => ({ id: b.id, name: b.title, modifiedTime: new Date().toISOString(), appProperties: b.app })) } };
        return { status: 404, json: { error: { message: 'fake: ' + path } } };
      }
      let m;
      if (path === '/v4/spreadsheets' && method === 'POST') { const id = 'BOOK' + this.seq++; this.books[id] = { id, title: body.properties.title, app: {}, sheets: (body.sheets || []).map(s => ({ sheetId: s.properties.sheetId, title: s.properties.title, rows: s.properties.gridProperties.rowCount, cols: s.properties.gridProperties.columnCount, cells: {} })) }; return { status: 200, json: Object.assign({ spreadsheetId: id }, this.meta(this.books[id])) }; }
      if ((m = path.match(/^\/v4\/spreadsheets\/([^/:]+):batchUpdate$/))) { const b = this.book(m[1]); const snap = JSON.stringify(b.sheets); try { const replies = body.requests.map(r => this.apply(b, r)); return { status: 200, json: { replies } }; } catch (e) { b.sheets = JSON.parse(snap); throw e; } }
      if ((m = path.match(/^\/v4\/spreadsheets\/([^/]+)\/values:batchGet$/))) { const b = this.book(m[1]); return { status: 200, json: { valueRanges: u.searchParams.getAll('ranges').map(r => this.read(b, r)) } }; }
      if ((m = path.match(/^\/v4\/spreadsheets\/([^/]+)\/values:batchUpdate$/))) { const b = this.book(m[1]); body.data.forEach(d => this.write(b, d.range, d.values)); return { status: 200, json: { totalUpdatedCells: 1 } }; }
      if ((m = path.match(/^\/v4\/spreadsheets\/([^/]+)\/values\/(.+):clear$/))) { const b = this.book(m[1]); const { s, r1, c1, r2, c2 } = this.parseA1(b, m[2]); for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) delete s.cells[r + ',' + c]; return { status: 200, json: {} }; }
      if ((m = path.match(/^\/v4\/spreadsheets\/([^/]+)\/values\/(.+)$/))) { const b = this.book(m[1]); if (method === 'PUT') { this.write(b, m[2], body.values); return { status: 200, json: {} }; } return { status: 200, json: this.read(b, m[2]) }; }
      if ((m = path.match(/^\/v4\/spreadsheets\/([^/]+)$/))) return { status: 200, json: this.meta(this.book(m[1])) };
      return { status: 404, json: { error: { message: 'fake: ' + method + ' ' + path } } };
    } catch (e) { return { status: e.status || 500, json: { error: { message: e.message } } }; }
  }
  // 테스트용 조회
  first() { return Object.values(this.books)[0]; }
  grid(title, maxR = 40, maxC = 12) { const s = this.first().sheets.find(x => x.title.indexOf(title) !== -1); if (!s) return null; const out = []; for (let r = 1; r <= Math.min(maxR, s.rows); r++) { const row = []; for (let c = 1; c <= Math.min(maxC, s.cols); c++) { const v = this.evalCell(s, s.cells[r + ',' + c]); row.push(v == null ? '' : v); } out.push(row); } return out; }
}
module.exports = { Fake };
