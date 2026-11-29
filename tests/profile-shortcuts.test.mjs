import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const { module: { ProfileShortcuts, StoryWorkspaceNav, useProfileNavigation } } = await runnerImport('./src/profile-shortcuts.tsx', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function NavigationTestPage({ collections = false }) {
  const navigation = useProfileNavigation()
  return createElement(collections ? StoryWorkspaceNav : ProfileShortcuts, { navigation })
}


test('each profile shortcut scrolls and focuses its section, even when its fragment is already selected', async t => {
  const ids = ['resume', 'target-role', 'experiences']
  const visited = []
  const scrolled = []
  const focused = []
  const targets = new Map(ids.map(id => [id, {
    closest() { return null },
    matches() { return false },
    scrollIntoView() { scrolled.push(id) },
    focus() { focused.push(id) },
  }]))
  const win = new EventTarget()
  win.location = new URL('https://studio.example/profile?from=guide')
  win.history = {
    pushState(_state, _title, url) {
      win.location = new URL(url, win.location)
      visited.push(win.location.hash)
    },
  }
  globalThis.window = win
  globalThis.document = { getElementById: id => targets.get(id) ?? null }
  let tree
  t.after(async () => {
    if (tree) await act(() => tree.unmount())
    delete globalThis.window
    delete globalThis.document
  })
  await act(() => { tree = create(createElement(NavigationTestPage)) })
  const links = tree.root.findAllByType('a')
  assert.deepEqual(links.map(link => link.props.href), ids.map(id => '#' + id))
  assert.deepEqual(scrolled, [])
  assert.deepEqual(focused, [])
  assert.ok(links.every(link => link.props['aria-current'] === undefined))
  async function activate(link, options = {}) {
    const event = Object.assign(new Event('click', { cancelable: true }), { button: 0, ...options })
    await act(() => link.props.onClick(event))
    return event.defaultPrevented
  }

  for (const [index, id] of ids.entries()) {
    assert.equal(await activate(links[index]), true)
    assert.equal(await activate(links[index]), true)
    assert.equal(win.location.hash, '#' + id)
    assert.equal(links[index].props['aria-current'], 'location')
  }
  assert.deepEqual(visited, ['#resume', '#target-role', '#experiences'])
  assert.equal(win.location.search, '?from=guide')
  assert.deepEqual(scrolled, ids.flatMap(id => [id, id]))
  assert.deepEqual(focused, scrolled)

  assert.equal(await activate(links[0], { ctrlKey: true }), false)
  assert.equal(win.location.hash, '#experiences')
  assert.equal(scrolled.length, 6)

  win.location.hash = '#target-role'
  await act(() => { win.dispatchEvent(new Event('hashchange')) })
  assert.equal(links[1].props['aria-current'], 'location')
  assert.equal(links[2].props['aria-current'], undefined)
  assert.equal(focused.at(-1), 'target-role')
})

test('direct story links and history reopen the archived original and update the collection switch', async t => {
  const calls = []
  const archive = { open: false, parentElement: null }
  const story = {
    open: false,
    matches: selector => selector === 'details',
    parentElement: {closest: () => archive.open ? null : archive},
    closest: () => !story.open ? story : !archive.open ? archive : null,
    querySelector: () => ({focus() { calls.push('focus-summary') }}),
    scrollIntoView() { calls.push('story') },
  }
  const workspace = { scrollIntoView() { calls.push('workspace') } }
  const eight = {
    matches: () => false,
    closest: selector => selector === '.profile-workspace' ? workspace : null,
    focus() { calls.push('eight') },
  }
  const win = new EventTarget()
  win.location = new URL('https://studio.example/profile?from=guide#experience-older')
  win.history = { pushState(_state, _title, url) { win.location = new URL(url, win.location) } }
  globalThis.window = win
  globalThis.document = { getElementById: id => ({'experience-older': story, 'behavioral-questions': eight})[id] }
  let tree
  t.after(async () => {
    if (tree) await act(() => tree.unmount())
    delete globalThis.window
    delete globalThis.document
  })
  await act(() => { tree = create(createElement(NavigationTestPage, {collections: true})) })
  const [stories, behavioral] = tree.root.findAllByType('a')
  assert.equal(story.open, true)
  assert.equal(archive.open, true)
  assert.equal(stories.props['aria-current'], 'location')
  assert.deepEqual(calls, ['focus-summary', 'story'])

  await act(() => behavioral.props.onClick({ button: 0, preventDefault() {} }))
  assert.equal(behavioral.props['aria-current'], 'location')
  assert.deepEqual(calls.slice(-2), ['eight', 'workspace'])
  assert.equal(win.location.search, '?from=guide')

  story.open = false
  archive.open = false
  win.location.hash = '#experience-older'
  await act(() => win.dispatchEvent(new Event('popstate')))
  assert.equal(story.open, true)
  assert.equal(archive.open, true)
  assert.deepEqual(calls.slice(-2), ['focus-summary', 'story'])
  assert.equal(stories.props['aria-current'], 'location')
})

test('a linked P&G material stays on the current profile when its host supplies a different base URL', async t => {
  const {module: { BehavioralCards }} = await runnerImport('./src/behavioral-cards.tsx', viteOptions)
  const baseURI = 'https://studio.example/'
  const page = 'https://studio.example/profile?from=guide'
  const win = new EventTarget()
  win.location = new URL(page + '#behavioral-questions')
  // The browser resolves pushState URLs against the document's base.
  win.history = { pushState(_state, _title, url) { win.location = new URL(url, baseURI) } }
  const target = {id: 'source', title:'测试项目', kind:'project', detail:'我的原稿', tags:[]}
  const archive = { open: false, parentElement: null }
  let focused = false
  const storyElement = {
    open: false, parentElement: {closest: () => archive.open ? null : archive},
    matches: () => true, closest: () => storyElement.open ? null : storyElement,
    querySelector: () => ({focus() { focused = true }}), scrollIntoView() {},
  }
  const eightElement = {matches: () => false, closest: () => null, focus() {}, scrollIntoView() {}}
  globalThis.window = win
  globalThis.document = {baseURI, getElementById: id => ({'behavioral-questions': eightElement, 'experience-source': storyElement})[id]}
  let tree
  t.after(async () => {
    if (tree) await act(() => tree.unmount())
    delete globalThis.window
    delete globalThis.document
  })
  const role = {role:'分析',company:'',jd:'岗位职责'}
  function EightTestPage() {
    const navigation = useProfileNavigation()
    return createElement(BehavioralCards, {target: role, stories:[target], language:'zh', available:false, save:async () => true,
      study:{...role,id:'s',language:'zh',competencies:[],storyIds:['source'],
        behavioral:[{id:'goal',question:'如何制定目标？',experienceId:'source',script:'原始素材。'}]},
      onFollowStory: navigation.follow,
    })
  }
  await act(() => { tree = create(createElement(EightTestPage)) })
  const link = tree.root.findByProps({className:'behavioral-source'})
  assert.equal(link.props.href, page + '#experience-source')
  const event = Object.assign(new Event('click',{cancelable:true}), {button:0})
  await act(() => link.props.onClick(event))
  assert.equal(event.defaultPrevented, true)
  assert.equal(win.location.href, page + '#experience-source')
  assert.ok(storyElement.open && archive.open && focused)
})

test('a saved experience exposes its original question before its manuscript is expanded', async t => {
  const {module: { ProfileStoryCard, StoryContent }} = await runnerImport('./src/story-content.tsx', viteOptions)
  const story = {title:'研究团队 · 访谈设计', question:'怎样确定访谈顺序？', detail:'先写下决策问题。\n\n再整理访谈提纲。',tags:['研究']}
  let tree
  t.after(() => act(() => tree?.unmount()))
  await act(() => { tree = create(createElement(ProfileStoryCard, {id:'research',story,metadata:'项目',competencies:story.tags[0]},
    createElement(StoryContent,{story,language:'zh',showQuestion:false}))) })
  const card = tree.root.findByType('details')
  assert.equal(card.props.id, 'experience-research')
  assert.equal(card.props.open, undefined)
  const summary = card.findByType('summary')
  assert.ok(summary.findByType('strong').children.includes(story.title))
  assert.deepEqual(summary.findByProps({className:'profile-story-preview'}).children,[story.question])
  assert.deepEqual(card.findAllByType('p').map(p=>p.children.join('')),['先写下决策问题。','再整理访谈提纲。'])
})
