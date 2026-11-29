import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter } from 'node:events'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'
import { allowAiUse, clearConnections } from '../src/ai-connection.ts'

const { module: { confirmAction, ConfirmationHost } } = await runnerImport('./src/confirmation.tsx', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function globals(t, values) {
  for (const [name, value] of Object.entries(values)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => { if (original) Object.defineProperty(globalThis, name, original); else delete globalThis[name] })
  }
}

test('confirmation queues overlapping decisions and cancels queued changes on navigation', async t => {
  const win = new EventTarget()
  const opener = { focus() {}, isConnected: true }
  globals(t, { window: win, document: { activeElement: opener }, HTMLElement: Object })
  let tree
  await act(() => {
    tree = create(createElement(ConfirmationHost), { createNodeMock: ({ type }) => type === 'dialog'
      ? { showModal() {}, close() {} } : { focus() {} } })
  })
  let first, second
  await act(() => {
    first = confirmAction('Delete notes?', 'Delete', { destructive: true })
    second = confirmAction('Use OpenAI?', 'Allow', { description: 'Your choice is saved here.' })
  })
  assert.equal(tree.root.findByType('h2').children[0], 'Delete notes?')
  await act(() => tree.root.findByType('dialog').props.onCancel({ preventDefault() {} }))
  assert.equal(await first, false)
  const dialog = tree.root.findByType('dialog')
  assert.equal(dialog.props['aria-describedby'], dialog.findByType('p').props.id)
  assert.equal(dialog.props['aria-labelledby'], dialog.findByType('h2').props.id)
  await act(() => dialog.findAllByType('button')[1].props.onClick())
  assert.equal(await second, true)
  assert.equal(tree.root.findAllByType('dialog').length, 0)
  await act(() => { first = confirmAction('Discard?', 'Discard'); second = confirmAction('Remove?', 'Remove') })
  await act(() => { win.dispatchEvent(new Event('popstate')) })
  assert.deepEqual(await Promise.all([first, second]), [false, false])
  await act(() => tree.unmount())
})

test('concurrent AI requests share consent, a reset cannot accept a stale dialog', async t => {
  const values = new Map()
  globals(t, { window: new EventTarget(), localStorage: {
    getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key),
  } })
  const answer = new EventEmitter()
  const ask = () => new Promise(resolve => answer.once('decision', resolve))
  const calls = [allowAiUse('openai', ask), allowAiUse('openai', ask)]
  assert.equal(answer.listenerCount('decision'), 1)
  clearConnections()
  answer.emit('decision', true)
  assert.deepEqual(await Promise.all(calls), [false, false])
  const retries = [allowAiUse('openai', ask), allowAiUse('openai', ask)]
  answer.emit('decision', true)
  assert.deepEqual(await Promise.all(retries), [true, true])
  assert.ok(await allowAiUse('openai', () => assert.fail('asked again')))
})
