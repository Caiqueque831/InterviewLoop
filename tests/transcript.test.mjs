import assert from 'node:assert/strict'
import test from 'node:test'
import { displayTranscript, joinTranscriptTurns, pdfPageText, splitLabelledTranscript, transcriptPages } from '../src/transcript.ts'

test('legacy excerpts reflow as prose and lists while preserving Latin words and decimals', () => {
  const raw = 'A：　我做了　 两 个项目：  •\r\n' +
    'North　　Market：我观察下单\n流失率，从 18 . 6 % 降至 12.\n\f\n4%。 •\n' +
    '下一项：我把区 域 分\n析写成简报。\n\n另一个团队也采用了这个方法。\n•'
  const expected = '我做了两个项目：\n• North Market：我观察下单流失率，从 18.6% 降至 12.4%。\n' +
    '• 下一项：我把区域分析写成简报。\n\n另一个团队也采用了这个方法。'
  assert.equal(displayTranscript(raw), expected)
  assert.equal(displayTranscript(expected), expected)
  assert.equal(displayTranscript('We checked the\norder funnel.\n\nI ran a follow-\nup inter\u00ad\nview.'), 'We checked the order funnel.\n\nI ran a follow-up interview.')
  assert.equal(displayTranscript('The rate went to 8.\n2 in July.'), 'The rate went to 8.2 in July.')
  assert.equal(displayTranscript('Q: 问题：如何连接供应、\nERP 和仓储？'), '如何连接供应、ERP 和仓储？')
  assert.equal(displayTranscript('⽬标\u0001在\u200b哪里？'), '目标在哪里？')
})

test('structured turns keep exact raw question and answer evidence across physical pages', () => {
  const original = '[00:05] 面 试 官：你怎　么判断数\n据？ A：我用　SQL\n检查了一遍。\n' +
    '追 问：是按月\n比较的吗？\n候　选 人：对，\n\f\n按同月比较。\n复盘备忘：内部笔记'
  const pairs = splitLabelledTranscript(original)
  assert.deepEqual(pairs.map(({question, answer, followUp}) => ({question, answer, followUp})), [
    { question: '你怎么判断数据？', answer: '我用 SQL检查了一遍。', followUp: false },
    { question: '是按月比较的吗？', answer: '对，按同月比较。', followUp: true },
  ])
  assert.deepEqual(pairs[0].evidence, ['你怎　么判断数\n据？','我用　SQL\n检查了一遍。'])
  assert.ok(pairs.every(row => row.evidence.every(excerpt => original.includes(excerpt))))
  assert.deepEqual(splitLabelledTranscript('Ｑ１．What changed?\nＡ１．Two steps.').map(p => p.question), ['What changed?'])
  assert.equal(splitLabelledTranscript('Q: First question?\nQ: Second question?\nA: Only one answer'), undefined)
})

test('model windows retain exact offsets including disjoint answer excerpts and omitted commentary', () => {
  const source = '怎么完\n成的？\n先验　证\n需求。\n（无关备注）\n再与 North   Lake 的\n团队复核。'
  const { segments, pages } = transcriptPages(source)
  assert.ok(segments.every(row => source.slice(row.start, row.end) === row.text))
  assert.equal(pages[0].segments[2], '先验证')
  const [item] = joinTranscriptTurns(source, segments, [{ offset: 0, turns: [
    { start: 0, end: 1, kind: 'question' }, { start: 2, end: 3, kind: 'answer' },
    { start: 5, end: 6, kind: 'answer' },
  ] }])
  assert.equal(item.question, '怎么完成的？')
  assert.equal(item.answer, '先验证需求。\n\n再与 North Lake 的团队复核。')
  assert.deepEqual(item.evidence, ['怎么完\n成的？','先验　证\n需求。','再与 North   Lake 的\n团队复核。'])
})

test('PDF geometry preserves adjacent glyphs, token boundaries and verbatim copy for notes', () => {
  const glyph = (str, x, width, end = false) => ({str, hasEOL: end, width, transform: [10,0,0,10,x,10]})
  const source = pdfPageText([glyph('分　析',0,14,true),glyph('pro',0,15),glyph('duct',15,16),glyph('team',35,15,true)], true)
  assert.equal(source,'分　析\nproduct team\n')
  assert.equal(displayTranscript(source),'分析product team')
})

test('a candidate roster listing the round is distinct from the first spoken turn', () => {
  const source = '访谈记录\n候选人：林同学　面试方：运营组　轮次：第 1 面\n\n面试官：怎样复核？\n候选人：按原始单据重新计算。'
  const rows = splitLabelledTranscript(source)
  assert.equal(rows.length, 1)
  assert.deepEqual(rows[0].evidence, ['怎样复核？', '按原始单据重新计算。'])
})

test('labelled candidate questions retain the employer answer and do not become scored follow-ups', () => {
  const source='面试官：你怎么验证结果？\n候选人：我比较了两个时段。\n面试官：你还有什么想问我的吗？\n候选人：新人负责哪个环节？\n面试官：先独立核对报表。\n候选人反问：常见挑战有哪些？\n面试官回答：前期要熟悉不同门店的流程。'
  const rows=splitLabelledTranscript(source)
  assert.equal(rows.length,3)
  assert.equal(rows[0].direction,undefined)
  assert.deepEqual(rows.slice(1).map(row=>[row.direction,row.question,row.answer]),[
    ['candidate','新人负责哪个环节？','先独立核对报表。'],['candidate','常见挑战有哪些？','前期要熟悉不同门店的流程。'],
  ])
  for(const row of rows) assert.ok(row.evidence.every(quote=>source.includes(quote)))
  const unlabelled='How is the team organized?\nOur team covers two regions.'
  const {segments}=transcriptPages(unlabelled)
  const [reverse]=joinTranscriptTurns(unlabelled,segments,[{offset:0,turns:[
    {start:0,end:0,kind:'candidateQuestion'},{start:1,end:1,kind:'interviewerAnswer'}]}])
  assert.equal(reverse.direction,'candidate')
  assert.equal(reverse.answer,'Our team covers two regions.')
})

test('a rhetorical question in the answer followed by a manager’s imperative remains two ordinary exchanges', () => {
  const rows = splitLabelledTranscript('面试官：你为什么选这个方向？\n候选人：我常问自己，用户到底关心什么？这就是我选择调研的原因。\n面试官：那就挑一个项目，讲讲你的做法。\n候选人：我从访谈笔记开始。')
  assert.equal(rows.length,2)
  assert.equal(rows[1].question,'那就挑一个项目，讲讲你的做法。')
  assert.equal(rows[0].direction,undefined)
})
