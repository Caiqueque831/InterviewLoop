import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { loadChartViews, viteOptions } from './load-ui.mjs'

const { module: { demoMaterials, demoReview, demoStories } } = await runnerImport('./src/demo-data.ts', viteOptions)
const { module: { fullIntroduction } } = await runnerImport('./src/sample-preparation.ts', viteOptions)
const { module: { fullIntro } } = await runnerImport('./src/sample-preparation-en.ts', viteOptions)
const { module: { sampleRecordings } } = await runnerImport('./src/sample-recordings.ts', viteOptions)
const { DemoPage, LanguageContext } = await loadChartViews()
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const button = (root, name) => root.find(node => node.type === 'button' && node.children.includes(name))
const click = control => act(async () => { await control.props.onClick() })

test('downloadable composite materials exactly match the displayed text, all cited passages, and each reviewed question and answer', async () => {
  for (const material of demoMaterials) {
    const source = await readFile(new URL('../public/demo-materials/' + material.file, import.meta.url), 'utf8')
    assert.equal(source, material.text)
  }
  const [resume, jd, transcript] = demoMaterials.map(row => row.text)
  assert.equal(demoStories.length, 4)
  for (const row of demoStories) {
    assert.ok(jd.includes(row.requirement))
    assert.ok(resume.includes(row.source))
    assert.ok(resume.includes(row.actionQuote))
    assert.ok(resume.includes(row.title.split(' · ')[0]))
    assert.ok(row.script.split(/\n\s*\n/u).length >= 3, row.title)
  }
  const companies = [/腾讯音乐|酷狗/u, /奥美/u, /蔚来/u, /TCL/iu]
  assert.equal(new Set(demoStories.map(story => story.skill)).size,4)
  for (const [i, story] of demoStories.entries()) assert.match(story.title,companies[i])
  assert.match(demoStories[0].source, /20%/u)
  assert.match(demoStories[2].source, /65%/u)
  assert.equal(demoReview.length, 19)
  assert.match(demoReview[0].question, /市场营销管培生/u)
  assert.match(demoReview[8].question, /小红书.*选题/u)
  assert.match(demoReview[14].question, /便利店销量/u)
  assert.deepEqual(demoReview.filter(row => row.recordOnly), [demoReview.at(-1)])
  assert.match(demoReview.at(-1).question, /了解|还.*问/u)
  assert.ok(new Set(demoReview.map(row => row.quality)).size >= 3)
  for (const turn of demoReview) {
    assert.ok(transcript.includes('面试官：' + turn.question + '\n候选人：' + turn.answer))
    if (turn.recordOnly) assert.deepEqual([turn.assessment,turn.reference,turn.action],['','',''])
    else assert.ok(turn.assessment && turn.reference && turn.action)
  }
})

test('the sample path works without a provider, preserves real storage, and resets example-only edits on a fresh visit', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected provider request') })
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB')
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, get() { throw new Error('unexpected personal workspace call') } })
  t.after(() => previous ? Object.defineProperty(globalThis, 'indexedDB', previous) : delete globalThis.indexedDB)
  let tree
  await act(() => { tree = create(createElement(DemoPage)) })
  t.after(() => act(() => tree.unmount()))
  let root = tree.root
  await click(button(root, demoMaterials[2].label.split(' / ')[0]))
  assert.ok(root.findByType('pre').children[0].includes(demoReview[2].answer))
  await click(button(root, '查看岗位与经历'))
  await click(button(root, demoStories[1].skill))
  assert.deepEqual(root.findAllByType('th').map(cell=>cell.children[0]),['JD 职责','核心能力','简历证据'])
  assert.ok(root.findAllByType('td').some(node => node.children.includes(demoStories[1].actionQuote)))
  await click(button(root, '用这段经历练习'))
  await click(button(root, '编辑'))
  await act(() => root.findByType('textarea').props.onChange({ target: { value: '课堂练习的一段示例改写。' } }))
  await click(button(root, '保存'))
  const add = button(root, '加入示例题库')
  await act(() => { add.props.onClick(); add.props.onClick() })
  for (const probe of demoStories[1].followUps) {
    assert.ok(root.findAllByType('strong').some(node => node.children.includes(probe.question)))
    assert.ok(root.findAllByType('p').some(node => node.children.includes(probe.answer)))
  }
  assert.equal(root.findByProps({className:'demo-bank'}).findAllByType('li').length, 1)
  await click(button(root, '查看示例复盘'))
  await click(root.findByProps({ 'aria-label':'下一题' }))
  assert.ok(root.findAllByType('blockquote').some(node => node.children.includes(demoReview[1].answer)))
  assert.ok(root.findAllByType('h3').some(node=>node.children.includes('面试官信号')))
  const suggestion = root.findByType('input')
  await act(()=>suggestion.props.onChange({target:{checked:true}}))
  assert.equal(root.findByType('input').props.checked,true)
  for (const turn of demoReview.slice(2)) {
    await click(root.findByProps({'aria-label':'下一题'}))
    assert.ok(root.findAllByType('blockquote').some(node=>node.children.includes(turn.answer)))
    if (!turn.recordOnly) assert.equal(root.findAllByType('input').length, 1)
  }
  assert.equal(root.findAllByType('input').length,0)
  assert.equal(root.findAllByType('details').length,0)
  await act(() => { tree.update(createElement(DemoPage, { key: 'fresh' })) })
  root = tree.root
  await click(button(root, '面试准备'))
  await click(button(root, demoStories[1].skill))
  const intro = root.find(node => node.type === 'summary' && node.children.includes('两分钟自我介绍')).parent
  assert.equal(intro.findAllByType('p').map(node=>node.children.join('')).join('\n\n'), fullIntroduction.script)
  const script = root.findByType('article').findAllByProps({className:'report-text'})[0]
  assert.deepEqual(script.findAllByType('p').map(node => node.children.join('')), demoStories[1].script.split(/\n\s*\n/u))
  assert.equal(root.findAllByProps({className:'demo-bank'}).length, 0)
  assert.equal(fetch.mock.callCount(), 0)
})

test('switching the offline résumé updates source, introduction and case bank together', async t => {
  let tree
  await act(() => { tree = create(createElement(DemoPage)) })
  t.after(() => act(() => tree.unmount()))
  const root = tree.root
  const choose = index => act(() => root.findAllByType('select').find(node => node.props['aria-label']?.startsWith('选择示例')).props.onChange({target:{value:String(index)}}))
  await choose(1)
  assert.match(root.findByProps({'data-resume-line':0}).children.join(''), /许澄/u)
  await click(button(root, '职位描述'))
  const overseasJD = await readFile(new URL('../public/demo-materials/job-description-integrated.txt', import.meta.url), 'utf8')
  assert.equal(root.findByType('pre').children.join(''), overseasJD.trim())
  assert.equal(root.findByType('select').props.value, 1)
  await click(button(root, '查看岗位与经历'))
  assert.doesNotMatch(root.findAllByType('td').map(cell=>cell.children.join('')).join(''), /酷狗|奥美/u)
  await click(button(root, '用这段经历练习'))
  const intro = () => root.find(node => node.type === 'summary' && node.children.includes('两分钟自我介绍')).parent
    .findAllByType('p').map(node=>node.children.join('')).join('')
  assert.match(intro(), /许澄/u)
  await click(button(root, '加入示例题库'))
  const overseasBank = root.find(node => node.props.bank).props.bank
  assert.equal(overseasBank.role, sampleRecordings[1].target.role)
  assert.equal(overseasBank.company, sampleRecordings[1].target.company)
  assert.doesNotMatch(overseasBank.prep[0].versions[0].text, /林禾|酷狗|奥美/u)
  await click(button(root, '原始材料'))
  await click(button(root, '职位描述'))
  await choose(0)
  assert.deepEqual(root.findByType('pre').children,[demoMaterials[1].text.trim()])
  await click(button(root, '示例简历'))
  assert.match(root.findByProps({'data-resume-line':0}).children.join(''), /林禾/u)
  await click(button(root, '面试准备'))
  assert.match(intro(), /林禾/u)
  assert.equal(root.findAllByProps({className:'demo-bank'}).length, 0)
})

test('each walkthrough reviews its own transcript, summary, coaching and candidate question, retaining its page and checked suggestions', async t => {
  const [primary, overseas] = sampleRecordings
  const overseasFile = await readFile(new URL('../public/demo-materials/' + overseas.file, import.meta.url), 'utf8')
  let tree
  const page = language => createElement(LanguageContext.Provider,{value:language},createElement(DemoPage))
  await act(() => { tree = create(page('zh')) })
  t.after(() => act(() => tree.unmount()))
  const root = tree.root
  const openTranscript = async index => {
    await click(button(root, '原始材料'))
    await click(button(root, '面试问答'))
    await act(() => root.findByProps({'aria-label':'选择面试记录'}).props.onChange({target:{value:String(index)}}))
  }
  const review = () => click(button(root, '逐题复盘'))
  const next = () => click(root.findByProps({'aria-label':'下一题'}))
  const check = () => act(() => root.findByType('input').props.onChange({target:{checked:true}}))

  await review()
  await check()
  for (let i=1; i<primary.turns.length; i++) await next()
  await openTranscript(1)
  assert.equal(root.findByType('pre').children.join(''), overseasFile.trim())
  assert.deepEqual(root.findByType('select').findAllByType('option').map(option=>option.children.join('')),
    ['林禾的消费品牌业务一面','许澄的海外整合营销业务一面'])
  await review()
  assert.ok(root.findAllByType('h2').some(node=>node.children.includes('许澄的海外整合营销业务一面')))
  assert.equal(root.findByProps({id:'demo-overall-title'}).children.join(''), '整场判断')
  assert.ok(root.findAllByType('p').some(node=>node.children.includes(overseas.summary[0].text)))
  assert.equal(root.findByType('input').props.checked, false)
  for (const [i, turn] of overseas.turns.entries()) {
    if (i) await next()
    const article = root.findByType('article')
    assert.equal(article.findByType('h3').children.join(''), turn.question)
    assert.equal(article.findByType('blockquote').children.join(''), turn.answer)
    if (turn.recordOnly) {
      assert.equal(article.findAllByType('input').length, 0)
    } else {
      assert.equal(article.findByType('label').children.at(-1), turn.action)
      assert.equal(article.findByType('details').findAllByType('p').map(row=>row.children.join('')).join('\n\n'), turn.reference)
    }
  }
  await openTranscript(0)
  assert.equal(root.findByType('pre').children.join(''), primary.text.trim())
  await review()
  assert.equal(root.findByType('article').findByType('h3').children.join(''), primary.turns.at(-1).question)
  for (let i=1; i<primary.turns.length; i++) await click(root.findByProps({'aria-label':'上一题'}))
  assert.equal(root.findByType('input').props.checked, true)

  await openTranscript(1)
  await review()
  await click(root.findByProps({'aria-label':'上一题'}))
  await act(() => tree.update(page('en')))
  assert.ok(root.findAllByType('h2').some(node => node.children.includes('Xu Cheng’s international integrated marketing interview')))
  assert.equal(root.findByProps({id:'demo-overall-title'}).children.join(''), 'Overall interview assessment')
  assert.ok(root.findAllByType('p').some(node => node.children.includes(overseas.summary[0].englishText)))
  const guide = overseas.guides.at(-1).en
  const article = root.findByType('article')
  assert.equal(article.findByType('label').children.at(-1), guide.action)
  assert.equal(article.findByProps({className:'review-manuscript'}).findAllByType('p').map(row=>row.children.join('')).join('\n\n'), guide.full)
  assert.equal(article.findByType('h3').children.join(''), overseas.english.turns.at(-2).question)
  assert.ok(article.findAllByType('blockquote').some(node => node.children.includes(overseas.english.turns.at(-2).answer)))
  assert.ok(article.findAllByType('blockquote').some(node => node.children.includes(overseas.turns.at(-2).answer)))

  await click(button(root,'Materials'))
  await click(button(root,'Interview questions and answers'))
  for (const [i, recording] of sampleRecordings.entries()) {
    const englishFile = await readFile(new URL('../public/demo-materials/' + recording.english.file, import.meta.url), 'utf8')
    assert.equal(recording.english.turns.length, recording.turns.length)
    assert.deepEqual(recording.english.turns.map(row => [row.question, row.answer]),
      Array.from(englishFile.matchAll(/^Interviewer: (.+)\nCandidate: (.+)$/gmu), match => match.slice(1)))
    await act(() => root.findByProps({'aria-label':'Select an interview transcript'}).props.onChange({target:{value:String(i)}}))
    assert.equal(root.findByType('pre').children.join(''), englishFile.trim())
    await click(button(root,'Show Chinese original'))
    assert.equal(root.findByType('pre').children.join(''), recording.text.trim())
    await click(button(root,'Show English translation'))
  }
})

test('the English offline walkthrough localizes the teaching material and preserves edits and source quotes', async t => {
  let tree
  const page = language => createElement(LanguageContext.Provider,{value:language},createElement(DemoPage))
  await act(()=>{tree=create(page('en'))})
  t.after(()=>act(()=>tree.unmount()))
  const root=tree.root
  await click(button(root,'Explore the role and stories'))
  assert.ok(root.findAllByType('td').every(cell=>!cell.children.some(value=>typeof value==='string'&&/\p{Script=Han}/u.test(value))))
  await click(button(root,'Practise with this story'))
  const intro = root.find(node => node.type === 'summary' && node.children.includes('Two-minute introduction')).parent
  assert.equal(intro.findAllByType('p').map(node=>node.children.join('')).join('\n\n'), fullIntro.script)
  assert.ok(root.findAllByType('blockquote').some(row=>row.children.includes(demoStories[0].source)))
  await click(button(root,'Edit'))
  await act(()=>root.findByType('textarea').props.onChange({target:{value:'My rehearsal text.'}}))
  await click(button(root,'Save'))
  await act(()=>tree.update(page('zh')))
  assert.ok(root.findAllByType('p').some(row=>row.children.includes('My rehearsal text.')))
  await act(()=>tree.update(page('en')))
  await click(button(root,'Explore the review'))
  assert.equal(root.findByType('article').findByType('h3').children.join(''), sampleRecordings[0].english.turns[0].question)
  assert.ok(root.findAllByType('blockquote').some(row=>row.children.includes(sampleRecordings[0].english.turns[0].answer)))
  assert.ok(root.findAllByType('p').every(row=>!row.children.some(value=>typeof value==='string'&&/\p{Script=Han}/u.test(value))))
  assert.ok(root.findAllByType('blockquote').some(row=>row.children.includes(demoReview[0].answer)))
  for (let index=1; index<demoReview.length-1; index++) {
    await click(root.findByProps({'aria-label':'Next question'}))
    assert.ok(root.findAllByType('blockquote').some(row => row.children.includes(demoReview[index].answer)))
    const label = root.findAllByType('h4').find(row => row.children.includes('Reference assessment'))
    assert.match(label?.children.join('') ?? '', /Reference assessment\s*·\s*[A-Za-z]+/u)
    assert.ok(root.findAllByType('p').every(row=>!row.children.some(value=>typeof value==='string'&&/\p{Script=Han}/u.test(value))))
  }
})
