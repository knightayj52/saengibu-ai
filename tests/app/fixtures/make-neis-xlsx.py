# 나이스 "엑셀내려받기" 꼴의 시험용 파일을 만든다 (가짜 학생·가짜 글). 실행: python3 tests/app/fixtures/make-neis-xlsx.py
import zipfile, os
from xml.sax.saxutils import escape
D = os.path.dirname(os.path.abspath(__file__))
NAMES = ['김가람', '이나래', '박다온', '최라온', '정마루', '한바다', '전학생']
def col(i): return chr(65 + i)
def build(path, head, rows):
    def cell(r, c, v): return '<c r="%s%d" t="inlineStr"><is><t xml:space="preserve">%s</t></is></c>' % (col(c), r, escape(v))
    body = ''.join('<row r="%d">%s</row>' % (ri + 1, ''.join(cell(ri + 1, ci, v) for ci, v in enumerate(r))) for ri, r in enumerate([head] + rows))
    z = zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED)
    z.writestr('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
    z.writestr('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    z.writestr('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>')
    z.writestr('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
    z.writestr('xl/sharedStrings.xml', '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"/>')
    z.writestr('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>%s</sheetData></worksheet>' % body)
    z.close()
S1 = '발표와 질문에 자신 있게 참여하며 친구의 의견을 존중하고 경청하는 태도가 돋보임.'
def beh(i):      # 0번 학생은 한도(1500 byte)에 거의 찬 글, 1번은 한 문장만 더 들어갈 글, 나머지는 넉넉한 글
    n = {0: 13, 1: 12}.get(i, 6)
    return ' '.join([S1] * n) + (' 맡은 일을 끝까지 해냄.' if i == 1 else '')
head = ['영역 구분', '학년도', '학년', '반', '번호', '학생개인번호', '성명']
build(os.path.join(D, 'neis-behavior.xlsx'), head + ['행동특성 및 종합의견'], [['행동특성및종합의견', '2026', '4', '2', str(i + 1), '20239990%02d' % i, nm, beh(i)] for i, nm in enumerate(NAMES)])
build(os.path.join(D, 'neis-autonomy.xlsx'), head + ['특기사항'], [['자율·자치활동_특기사항', '2026', '4', '2', str(i + 1), '20239990%02d' % i, nm, '학급 규칙 정하기에서 자신의 생각을 말하고 친구 의견을 경청함. 학급 임원 선거에서 공약을 살피고 신중하게 투표함.\n\n(보드게임부) 규칙을 지키며 놀이를 즐기고 활동 후 정리를 꼼꼼하게 함.'] for i, nm in enumerate(NAMES)])
print('ok')
