# 테스트용 한글(hwpx) 모형 만들기: 앞쪽 총괄표 + (수행평가 기준안 + 평가지) N쌍 — 실제 파일의 구조(문단·표·가로 병합 칸·표 안의 표·도형 안 글)를 흉내
# 쓰는 법: python3 make-hwpx.py plan-64p.hwpx 32    (학생 정보 없음, 모두 지어낸 내용)
import zipfile, sys
from xml.sax.saxutils import escape as E
NS = 'xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph"'
def P(*runs): return '<hp:p>' + ''.join(runs) + '</hp:p>'
def T(s): return '<hp:run><hp:t>%s</hp:t></hp:run>' % E(s)
def RECT(s): return '<hp:run><hp:rect><hp:drawText><hp:subList>%s</hp:subList></hp:drawText></hp:rect></hp:run>' % P(T(s))
def TBL(rows):   # rows: [[(text or xml, colspan)]]
    out = ['<hp:run><hp:tbl>']
    for r, row in enumerate(rows):
        out.append('<hp:tr>'); c = 0
        for cell in row:
            txt, span = cell if isinstance(cell, tuple) else (cell, 1)
            body = txt if txt.startswith('<hp:') else P(T(txt))
            out.append('<hp:tc><hp:subList>%s</hp:subList><hp:cellAddr colAddr="%d" rowAddr="%d"/><hp:cellSpan colSpan="%d" rowSpan="1"/></hp:tc>' % (body, c, r, span)); c += span
        out.append('</hp:tr>')
    out.append('</hp:tbl></hp:run>'); return P(''.join(out))
SUBJ = [('국어','국'),('수학','수'),('사회','사'),('과학','과'),('도덕','도'),('체육','체'),('음악','음'),('미술','미')]
evals = []
for i in range(int(sys.argv[2]) if len(sys.argv) > 2 else 32):
    name, ab = SUBJ[i % 8]; k = i // 8 + 1
    evals.append(dict(subject=name, code='[4%s%02d-%02d]' % (ab, k, i % 5 + 1), unit='%d. %s 단원 %d' % (k, name, k), n=i))
def crit(e): return '%s %s 시간에 배운 내용 %d을 생활 속에서 찾아 설명하고 문제를 해결하는 능력을 기른다.' % (e['code'], e['subject'], e['n'] + 1)
def lv(e, w): return '%s 내용 %d을 조사하고, %s 설명한다.' % (e['subject'], e['n'] + 1, {'상': '근거를 들어 올바르게', '중': '알맞게', '하': '도움을 받아 일부를'}[w])
body = [P(T('2026학년도 4학년 2학기 평가 계획')), TBL([['과목', '영역', '성취기준', '평가 요소', '평가 방법', '평가 시기']] + [[e['subject'], '영역%d' % (e['n'] % 4), crit(e), '내용 %d 조사하고 해결하기' % (e['n'] + 1), '활동 보고서', '%d월 %d주' % (9 + e['n'] // 11, e['n'] % 4 + 1)] for e in evals])]
for e in evals:
    n = e['n'] + 1
    score = TBL([[('평가 항목 (1)', 1), ('내용 %d을 조사해서 한 가지를 명확하게 제시했는가?' % n, 2)], ['채점 기준', '3점', '위의 평가 항목을 80%~100% 충족하는 경우'], ['채점 기준', '2점', '위의 평가 항목을 50%~79% 충족하는 경우'], ['채점 기준', '1점', '위의 평가 항목을 50% 미만으로 충족하는 경우'],
                 [('평가 항목 (2)', 1), ('선택한 내용의 원인을 올바르게 파악하고 합리적인 방안을 제시했는가?', 2)], ['채점 기준', '3점', '위의 평가 항목을 80%~100% 충족하는 경우'], ['채점 기준', '2점', '위의 평가 항목을 50%~79% 충족하는 경우'], ['채점 기준', '1점', '위의 평가 항목을 50% 미만으로 충족하는 경우']])
    body += [P(T('%s 수행평가 기준안' % e['subject'])), P(T('2026학년도'), '<hp:run><hp:tab/></hp:run>', T('4학년 2학기')),
      TBL([['단원명', (e['unit'], 3), '평가시기', '10월 2주'], ['평가요소', ('내용 %d 조사하고 해결하기' % n, 5)], ['성취기준', (crit(e), 5)], ['영 역', '영역%d' % (e['n'] % 4), '평가유형', '활동 보고서', '대상', '모둠 또는 개인'], ['준비물', ('필기구, 스마트 기기', 5)],
           ['수업.평가 주안점', ('▪ 여러 가지 %s 내용 %d에 대해 살펴봄. 모둠에서 해결하고 싶은 문제 %d을 한 가지 정함. 문제를 해결하기 위한 방안을 생각해서 실천해 본 후에 느낀 점을 말함. ⇒(활동 보고서) 내용 %d을 조사해서 원인을 파악하고 합리적인 해결 방안을 제시한 후에 실천하는 과정 모두를 평가함. 생각한 해결 방안을 실제로 실천에 옮기는 과정을 관찰하여 평가에 반영함.' % (e['subject'], n, n, n), 5)],
           [('평가 기준', 6)], ['상', (lv(e, '상'), 5)], ['중', (lv(e, '중'), 5)], ['하', (lv(e, '하'), 5)], [('예시 답안', 6)], [(score, 6)]]),
      P(RECT('수행평가'), RECT(e['subject']), RECT(e['unit']), RECT('-내용 %d 조사하고 해결하기-' % n), RECT('4학년      반      번'), RECT('이름:')),
      P(T('※ %s 내용 %d을 조사하고 해결 방안을 생각해 봅시다.' % (e['subject'], n))),
      P(RECT('1'), T('%s 내용 %d을 조사해서 한 가지를 선택해 봅시다.' % (e['subject'], n))), TBL([['']]),
      P(RECT('2'), T('선택한 문제 %d의 발생 원인을 조사해 봅시다.' % n)), TBL([['']]),
      P(RECT('3'), T('선택한 문제 %d의 해결 방안과 그렇게 생각한 이유를 말해 봅시다.' % n)), TBL([['해결 방안', ''], ['그렇게 생각한 이유', '']]),
      P(RECT('4'), T('생각한 해결 방안 %d을 실천해 봅시다.' % n)), TBL([['실천 방법', ''], ['실천한 후 느낀 점', '']])]
xml = '<?xml version="1.0" encoding="UTF-8"?><hs:sec %s>%s</hs:sec>' % (NS, ''.join(body))
with zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('mimetype', 'application/hwp+zip'); z.writestr('Contents/section0.xml', xml)
print(len(xml), 'chars xml,', len(evals), 'evals')
