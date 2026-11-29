import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { renderToStaticMarkup } from 'react-dom/server'
import { emptyData } from '../src/model.ts'
import { loadChartViews } from './load-ui.mjs'
import { sampleModeForTest } from './sample-mode.mjs'

const { Dashboard, PracticePaths, LanguageContext } = await loadChartViews()
globalThis.IS_REACT_ACT_ENVIRONMENT = true

test('the two materials paths choose the correct workspace and destination in either language', async t => {
  const restore = sampleModeForTest(false)
  const routes = []
  window.location = { assign: route => routes.push([localStorage.getItem('interviewloop.material-mode'), route]) }
  const realRecord = '{"role":"My own role"}'
  localStorage.setItem('own-record', realRecord)
  let tree
  const render = (language = 'zh') => createElement(LanguageContext.Provider, { value: language }, createElement(PracticePaths))
  await act(() => { tree = create(render()) })
  t.after(async () => { await act(() => tree.unmount()); restore() })

  const [sample, personal] = tree.root.findAllByType('button')
  assert.deepEqual(tree.root.findAllByType('strong').map(label => label.children[0]), ['用示例试一场', '用我的简历准备'])
  const sampleDescription = () => tree.root.findByProps({ id: sample.props['aria-describedby'] }).children[0]
  assert.equal(sampleDescription(), '用示例简历测试，免 API Key。')
  const personalDescription = () => tree.root.findByProps({id:personal.props['aria-describedby']}).children[0]
  assert.equal(personalDescription(), '先导入简历，可连接 AI 深挖经历。')
  await act(sample.props.onClick)
  assert.deepEqual(routes.pop(), ['example','/profile?from=guide'])
  await act(sample.props.onClick)
  assert.deepEqual(routes.pop(), ['example','/profile?from=guide'])
  await act(personal.props.onClick)
  assert.deepEqual(routes.pop(), ['personal','/profile#resume'])

  const profile = {model:'example-model',key:'test-key',check:{at:'2026-01-01T12:00:00Z',state:'verified'}}
  localStorage.setItem('interviewloop.ai.connections.v1', JSON.stringify({ active:'openai', profiles:{openai:profile} }))
  await act(() => tree.update(render('en')))
  assert.deepEqual(tree.root.findAllByType('strong').map(label => label.children[0]), ['Try a sample interview', 'Prepare with my résumé'])
  assert.equal(sampleDescription(), 'Try the sample résumé. No API key.')
  assert.equal(personalDescription(), 'Import your résumé. Connect AI to develop stories.')
  await act(personal.props.onClick)
  assert.deepEqual(routes.pop(), ['personal','/profile#resume'])
  assert.equal(localStorage.getItem('own-record'),realRecord)
})

test('the expanded home guide sits above the task and radar, including after the user has saved a résumé and interview', () => {
  const existing = emptyData()
  existing.sources = [{id:'cv',kind:'paste',name:'My résumé',text:'Consumer insights project'}]
  existing.profile.sourceId = 'cv'
  existing.interviews.push({id:'my-interview',company:'A brand',role:'Marketing',round:'1',jd:'Research consumers',
    date:'',status:'preparing',sourceIds:['cv'],prep:[],review:[],checklist:[]})
  for (const data of [emptyData(),existing]) {
    const render = () => renderToStaticMarkup(createElement(Dashboard,{data,save:async()=>true,navigate(){},onCreated(){}}))
    const expanded = render()
    const landmarks = ['class="journal-heading"', 'class="studio-guide"', 'class="guide-shortcuts"',
      'class="practice-paths"', 'class="studio-opening"', 'id="dashboard-radar"', 'class="studio-planner"']
    const positions = landmarks.map(marker=>expanded.indexOf(marker))
    assert.ok(positions.every((position,i)=>position>=0 && (i===0 || position>positions[i-1])))
    for (const label of ['用示例试一场','用我的简历准备']) assert.equal(expanded.split(label).length-1,1)
    data.settings.guideDismissed = true
    const collapsed = render()
    assert.match(collapsed,/展开新手引导/)
    assert.doesNotMatch(collapsed,/class="(?:guide-shortcuts|guide-caption|practice-paths)"|用示例试一场|用我的简历准备/)
    assert.match(collapsed,/id="dashboard-radar"/)
  }
})
