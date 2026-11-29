import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { emptyData } from '../src/model.ts'
import { loadChartViews } from './load-ui.mjs'

const { Dashboard, DashboardRadar, LanguageContext, CompanionSettings, PauseButton } = await loadChartViews()
globalThis.IS_REACT_ACT_ENVIRONMENT = true

async function mount(t, View, props, language) {
  let tree
  const element = (nextProps, locale) => createElement(LanguageContext.Provider, { value: locale }, createElement(View, nextProps))
  await act(() => { tree = create(element(props, language)) })
  t.after(() => act(() => tree.unmount()))
  return { root: tree.root, update: (nextProps, locale) => act(() => tree.update(element(nextProps, locale))) }
}

function host(root, type, name, value) {
  return root.find(node => node.type === type && node.props[name] === value)
}

function fixture(id) {
  return { id, company: 'Existing co.', role: 'Earlier role', date: '2099-04-05', status: 'preparing',
    sourceIds: [], prep: [], checklist: [], review: [], round: '', jd: 'Existing job description' }
}

function createFormData(t) {
  const fields = new FormData()
  t.mock.method(globalThis, 'FormData', function () { return fields })
  return fields
}

test('starting from saved personal stories prefills the target and takes the new interview to project cases', async t => {
  let data = emptyData()
  data.sources = [{id:'my-resume',kind:'paste',name:'My résumé',text:'Retail project.'}]
  data.profile.sourceId = 'my-resume'
  data.profile.target = {company:'Retail brand',role:'Retail management trainee',jd:'Plan a retail launch.'}
  data.profile.experiences = [{id:'project',kind:'project',title:'Launch',detail:'I worked on a launch.',tags:[],evidence:null}]
  const navigations = []
  const browser = breakEnvironment(t)
  browser.page.location = {search:'',hash:''}
  const {root} = await mount(t, Dashboard, {
    data, navigate:path=>navigations.push(path), onCreated() {},
    save:async update=>{data=update(data);return true},
  }, 'en')
  t.after(browser.restore)
  browser.page.location = {search:'?from=stories',hash:'#create-interview'}
  await act(() => browser.page.dispatchEvent(new Event('hashchange')))
  const form = host(root,'form','id','new-interview')
  assert.equal(host(form,'input','name','company').props.value,data.profile.target.company)
  assert.equal(host(form,'input','name','role').props.value,data.profile.target.role)
  assert.equal(host(form,'textarea','name','jd').props.value,data.profile.target.jd)
  const fields = createFormData(t)
  for (const [name,value] of Object.entries(data.profile.target)) fields.set(name,value)
  await act(() => form.props.onSubmit({preventDefault() {},currentTarget:{}}))
  assert.deepEqual(navigations,['/interviews/' + data.interviews[0].id + '/prepare#project-cases'])
})

test('the homepage has one create entry for empty and populated workspaces, validates input, then opens résumé import for the saved interview', async t => {
  let data = emptyData(), created = 0
  const navigations = []
  const props = () => ({ data, onCreated: () => { created++ }, navigate: path => navigations.push(path),
    save: async transform => { data = transform(data); return true } })
  const browser = breakEnvironment(t)
  const { root, update } = await mount(t, Dashboard, props(), 'zh')
  t.after(browser.restore)
  const createButton = () => host(root, 'button', 'id', 'create-interview')
  assert.ok(createButton().children.includes('新建面试'))
  const defaultPortrait = host(root, 'img', 'alt', '女生搭子').props.src
  data = { ...data, interviews: [fixture('existing')], settings: { ...data.settings, companionGender: 'male', reportLanguage: 'en' } }
  await update(props(), 'en')
  assert.ok(createButton().children.includes('New interview'))
  assert.notEqual(host(root, 'img', 'alt', 'Male companion').props.src, defaultPortrait)
  await act(() => createButton().props.onClick())
  const form = host(root, 'form', 'id', 'new-interview')
  const fields = createFormData(t)
  const submit = () => act(() => form.props.onSubmit({ preventDefault() {}, currentTarget: {} }))
  await submit()
  assert.equal(created, 0)
  assert.deepEqual(navigations, [])
  assert.ok(root.findByProps({ role: 'alert' }))
  for (const [name, value] of Object.entries({ company: ' Test company ', role: 'Test role', jd: 'A real job description.', date: '2028-04-10' })) {
    fields.set(name, value)
  }
  await submit()
  const saved = data.interviews[1]
  assert.equal(data.interviews.length, 2)
  assert.equal(data.interviews[0].id, 'existing')
  assert.equal(saved.company, 'Test company')
  assert.equal(saved.date, '2028-04-10')
  assert.equal(saved.status, 'pending')
  assert.equal(created, 1)
  assert.equal(data.profile.targetInterviewId, saved.id)
  assert.deepEqual(navigations, ['/profile#resume'])
})

test('interview history expands all older records and links them to preparation or review', async t => {
  const data = { ...emptyData(), interviews: Array.from({ length: 6 }, (_, index) =>
    ({ ...fixture(String(index)), status: index === 0 ? 'reviewed' : 'preparing' })) }
  const navigations = []
  const browser = breakEnvironment(t)
  const { root } = await mount(t, Dashboard, { data, onCreated() {}, navigate: path => navigations.push(path), save: async () => true }, 'en')
  t.after(browser.restore)
  const records = () => root.findAll(node => node.type === 'a' && node.props.className === 'interview-line')
  const expand = host(root, 'button', 'aria-controls', 'history-records')
  assert.equal(records().length, 4)
  assert.equal(records()[0].props.href, '/interviews/5/prepare')
  await act(() => expand.props.onClick())
  assert.equal(expand.props['aria-expanded'], true)
  assert.equal(records().length, 6)
  await act(() => records().at(-1).props.onClick({ button: 0, preventDefault() {} }))
  assert.deepEqual(navigations, ['/interviews/0/review'])
  await act(() => expand.props.onClick())
  assert.equal(records().length, 4)
})

test('older workspaces default to the female companion, and saving a choice persists across remounts and language changes', async t => {
  // The older settings shape contains only reportLanguage. Clone each save to mimic persistence.
  let persisted = { ...emptyData(), settings: { reportLanguage: 'en' }, interviews: [fixture('preserved')] }
  const props = () => ({ data: structuredClone(persisted), save: async change => {
    persisted = structuredClone(change(persisted)); return true
  } })
  const view = await mount(t, CompanionSettings, props(), 'en')
  function option(root, value) {
    const input = host(root, 'input', 'value', value)
    assert.equal(input.props.name, 'companion-gender')
    assert.equal(input.props.type, 'radio')
    return input
  }
  assert.ok(view.root.findByProps({ 'aria-label': 'Choose a companion' }))
  assert.equal(option(view.root, 'female').props.checked, true)
  assert.equal(option(view.root, 'male').props.checked, false)
  await act(() => option(view.root, 'male').props.onChange({ currentTarget: { checked: true, value: 'male' }, target: { checked: true, value: 'male' } }))
  assert.equal(persisted.settings.companionGender, 'male')
  assert.equal(persisted.settings.reportLanguage, 'en')
  assert.deepEqual(persisted.interviews.map(row => row.id), ['preserved'])
  const restored = await mount(t, CompanionSettings, props(), 'zh')
  assert.equal(option(restored.root, 'male').props.checked, true)
  assert.equal(option(restored.root, 'female').props.checked, false)
  assert.ok(restored.root.findByProps({ 'aria-label': '选择搭子形象' }))
  await act(() => option(restored.root, 'female').props.onChange({ currentTarget: { checked: true, value: 'female' }, target: { checked: true, value: 'female' } }))
  assert.equal(persisted.settings.companionGender, 'female')
})

// Control the browser events and monotonic clock used by the break dialog.
function breakEnvironment(t) {
  const page = new EventTarget(), document = new EventTarget()
  let time = 0, nextId = 0
  const intervals = new Map()
  page.setInterval = callback => { intervals.set(++nextId, callback); return nextId }
  page.clearInterval = id => intervals.delete(id)
  document.hidden = false
  const entries = [{ route: 'home' }]
  const history = {
    get state() { return entries.at(-1) },
    pushState(state) { entries.push(state) },
    back() { if (entries.length > 1) { entries.pop(); page.dispatchEvent(new Event('popstate')) } },
  }
  const globals = { window: page, document, history }
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true })
  t.mock.method(performance, 'now', () => time)
  return {
    page, document, history,
    advance(ms) { time += ms; for (const callback of intervals.values()) callback() },
    restore() { for (const key of Object.keys(globals)) delete globalThis[key] },
  }
}

test('header quotes start in English, respect reduced motion, and rotate only while playing', async t => {
  const env = breakEnvironment(t)
  const preference = new EventTarget()
  preference.matches = true
  env.page.matchMedia = () => preference
  const props = { data: emptyData(), onCreated() {}, navigate() {}, save: async () => true }
  const { root } = await mount(t, Dashboard, props, 'zh')
  t.after(env.restore)
  const header = host(root, 'header', 'className', 'journal-heading')
  const quote = host(header, 'div', 'className', 'studio-encouragement')
  const text = () => host(quote, 'p', 'lang', 'en').children[0]
  const toggle = () => act(() => quote.findByType('button').props.onClick())
  const tick = () => act(() => env.advance(10000))
  assert.equal(text(), 'I want it, I got it')
  await tick()
  assert.equal(text(), 'I want it, I got it')
  await toggle()
  await tick()
  const second = text()
  assert.notEqual(second, 'I want it, I got it')
  await toggle()
  await tick()
  assert.equal(text(), second)
})

test('the break timer pauses, survives background time, resumes, finishes, and restores navigation on exit', async t => {
  const env = breakEnvironment(t)
  const { root } = await mount(t, PauseButton, {}, 'en')
  t.after(env.restore)
  const button = name => root.find(node => node.type === 'button' && node.children.includes(name))
  const click = name => act(() => button(name).props.onClick())
  const progress = () => root.findByType('progress').props.value
  const advance = ms => act(() => env.advance(ms))
  const open = () => root.findAllByType('dialog').length > 0
  await click('Take a breather')
  assert.ok(open())
  assert.equal(env.history.state.route, 'home')
  assert.equal(root.findByType('progress').props.max, 24)
  assert.equal(progress(), 0)
  await advance(3600)
  assert.equal(progress(), 3)
  await click('Pause')
  await advance(8000)
  assert.equal(progress(), 3)
  await click('Resume')
  await advance(1500)
  assert.equal(progress(), 5)
  await act(() => { env.document.hidden = true; env.document.dispatchEvent(new Event('visibilitychange')) })
  await advance(15000)
  assert.equal(progress(), 5)
  await act(() => { env.document.hidden = false; env.document.dispatchEvent(new Event('visibilitychange')) })
  await advance(1000)
  assert.equal(progress(), 5)
  await click('Resume')
  await advance(30000)
  assert.equal(progress(), 24)
  assert.ok(button('Back to home'))
  await click('Back to home')
  assert.equal(open(), false)
  assert.deepEqual(env.history.state, { route: 'home' })
  await click('Take a breather')
  assert.equal(progress(), 0)
  await act(() => env.history.back())
  assert.equal(open(), false)
  await click('Take a breather')
  await act(() => root.findByType('dialog').props.onKeyDown({ key: 'Escape', preventDefault() {} }))
  assert.equal(open(), false)
  await click('Take a breather')
  await click('End break')
  assert.equal(open(), false)
  assert.deepEqual(env.history.state, { route: 'home' })
})


test('empty radar axes in both languages show prompts and route to the next real step', async t => {
  const data = emptyData()
  const { root, update } = await mount(t, DashboardRadar, { data }, 'en')
  const axis = key => host(root, 'button', 'data-dimension', key)
  assert.equal(root.findAll(node => node.type === 'g' && node.props['data-radar-series']).length, 0)
  await act(() => axis('clarity').props.onClick())
  assert.equal(axis('clarity').props['aria-pressed'], true)
  assert.match(axis('clarity').props['aria-label'], /Mean —.*Questions 0/)
  assert.equal(root.findByType('a').props.href, '/#create-interview')
  const record = { ...fixture('saved'), review: [{ id: 'question', confirmed: true, question: '为什么？', answer: '为了验证数据。', versions: [], evidence: [] }] }
  await update({ data: { ...data, interviews: [record] } }, 'zh')
  assert.match(axis('clarity').props['aria-label'], /表达清晰度.*均分 —.*题数 0/)
  assert.equal(root.findByType('a').props.href, '/interviews/saved/review#review-question')
  assert.equal(root.findAll(node => node.type === 'g' && node.props['data-radar-series']).length, 0)
})

test('dashboard radar selects question evidence and toggles the prior overlay without altering the current scores', async t => {
  const record = (id, date, ratings) => ({ ...fixture(id), date, review: Object.entries(ratings).map(([key, value]) => ({
    id: key + id, question: 'Question ' + key, answer: 'Answer ' + key, confirmed: true, versions: [], evidence: [],
    rubricVersion: 'text-v1', scores: { [key]: value }, selfAssessment: { rubricVersion: 'self-text-v1', scores: { [key]: 5 } },
  })) })
  const data = { ...emptyData(), interviews: [record('prior', '2028-01-01', { clarity: 4, evidence: 5 }),
    record('current', '2028-01-02', { clarity: 3, evidence: 1 })] }
  const { root } = await mount(t, DashboardRadar, { data }, 'en')
  const axis = key => host(root, 'button', 'data-dimension', key)
  const overlay = kind => root.findAll(node => node.type === 'g' && node.props['data-radar-series'] === kind)
  assert.equal(axis('evidence').props['aria-pressed'], true)
  await act(() => axis('clarity').props.onClick())
  const link = new URL(root.findByType('a').props.href, 'https://example.invalid')
  assert.equal(link.pathname, '/interviews/current/review')
  assert.equal(link.hash, '#review-claritycurrent')
  const dot = group => group.find(node => node.type === 'circle' && node.props['data-axis'] === 'clarity').props
  const current = dot(overlay('current')[0])
  assert.equal(overlay('previous').length, 1)
  const toggle = () => root.find(node => node.type === 'input' && node.props.type === 'checkbox')
  await act(() => toggle().props.onChange({ target: { checked: false } }))
  assert.equal(overlay('previous').length, 0)
  assert.deepEqual(dot(overlay('current')[0]), current)
  await act(() => toggle().props.onChange({ target: { checked: true } }))
  assert.equal(overlay('previous').length, 1)
})

test('connection settings persist on remount, keep the key on model-only edits, and isolate provider requests', async t => {
  const { ConnectionSettings } = await loadChartViews()
  const events = new EventTarget()
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const memory = new Map()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: events })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => memory.get(k), setItem: (k, v) => memory.set(k, v), removeItem: k => memory.delete(k),
  } })
  const calls = []
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    calls.push([init.headers['X-InterviewLoop-Provider'], init.headers['X-InterviewLoop-Model'], init.headers.Authorization])
    return Response.json({ output: { connected: true } })
  })
  events.addEventListener('interviewloop:confirm', event => { event.preventDefault(); event.detail.resolve(true) })
  let tree
  const draw = async () => act(() => {
    tree = create(createElement(ConnectionSettings, { language: 'zh', status: { configured: true } }))
  })
  await draw()
  t.after(async () => {
    await act(() => tree.unmount())
    for (const [name, descriptor] of [['window', previousWindow], ['localStorage', previousStorage]]) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
    }
  })
  const input = () => tree.root.findAllByType('input')
  const change = (element, value) => act(() => element.props.onChange({ target: { value } }))
  const submit = () => act(() => tree.root.findByType('form').props.onSubmit({ preventDefault() {} }))
  const button = name => tree.root.findAllByType('button').find(node => node.children.includes(name))
  const probe = async () => act(async () => {
    button('测试连接').props.onClick()
    await new Promise(resolve => setTimeout(resolve, 15))
  })
  assert.equal(input()[0].props.value, 'gpt-6-luna')
  await change(input()[1], 'first-key')
  await submit()
  await act(() => tree.unmount())
  await draw()
  assert.equal(input()[1].props.required, false)
  assert.equal(input()[1].props.value, '')
  await change(input()[0], 'first-model')
  await submit()
  await probe()
  await change(tree.root.findByType('select'), 'groq')
  assert.equal(input()[1].props.required, true)
  await change(input()[0], 'second-model')
  await change(input()[1], 'second-key')
  await submit()
  await probe()
  await change(tree.root.findByType('select'), 'openai')
  assert.equal(input()[0].props.value, 'first-model')
  await submit()
  await probe()
  assert.deepEqual(calls, [
    ['openai', 'first-model', 'Bearer first-key'], ['groq', 'second-model', 'Bearer second-key'],
    ['openai', 'first-model', 'Bearer first-key'],
  ])
  await act(() => button('清除此配置').props.onClick())
  assert.equal(input()[1].props.required, true)
  assert.equal(input()[0].props.value, 'gpt-6-luna')
})
