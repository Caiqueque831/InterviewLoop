import { refreshPendingSampleMotivation } from './sample-saved-practice'
import { emptyData, type LocalData } from './model'
import { normalizeIntroductionTiming } from './introduction-timing'
import { removeRetiredSampleInterviews } from './retired-interviews'
import { readSampleMode } from './material-settings'
import { relocateIntegratedDrafts } from './sample-preparation-migration'
import { createSampleWorkspace, ensureSampleWorkspace, upgradeSampleMaterials } from './sample-workspace'

let connection: Promise<IDBDatabase> | undefined
let changes: BroadcastChannel | undefined
const sharedPreferences = 'interface-preferences-v1'
const personalKey = 'current'
const exampleKey = 'example-v1'

function workspaceChannel() {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
  try { return changes ??= new BroadcastChannel('interviewloop.workspace.changed') }
  catch { return undefined }
}

export function onWorkspaceChange(refresh: () => void, sample = readSampleMode()) {
  if (typeof window === 'undefined') return () => {}
  const tab = window
  const channel = workspaceChannel()
  const onMessage = (event: MessageEvent) => {
    if (event.data === 'saved' || event.data?.preferences || event.data?.sample === sample) refresh()
  }
  channel?.addEventListener('message', onMessage)
  tab.addEventListener('focus', refresh)
  return () => {
    channel?.removeEventListener('message', onMessage)
    tab.removeEventListener('focus', refresh)
  }
}

function database(): Promise<IDBDatabase> {
  if (connection) return connection
  connection = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('interviewloop', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('workspace')
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => { db.close(); connection = undefined }
      db.onclose = () => { connection = undefined }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  }).catch(error => {
    connection = undefined
    throw error
  })
  return connection
}

type Change = (data: LocalData) => LocalData

async function workspace(sample: boolean, change?: Change, selectExample: boolean | string = false): Promise<LocalData> {
  const db = await database()
  const key = sample ? exampleKey : personalKey
  return new Promise((resolve, reject) => {
    // Seed the example only once, even if two tabs open it at the same time.
    const transaction = db.transaction('workspace', 'readwrite')
    const store = transaction.objectStore('workspace')
    const saved = store.get(key)
    const preferences = store.get(sharedPreferences)
    let next: LocalData
    let changedPreferences = false
    function apply(settings?: LocalData['settings']) {
      try {
        const stored: LocalData = saved.result ?? (sample ? createSampleWorkspace() : emptyData())
        const currentMaterials = sample ? upgradeSampleMaterials(stored) : removeRetiredSampleInterviews(stored)
        const selected = sample && selectExample ? ensureSampleWorkspace(currentMaterials, typeof selectExample === 'string' ? selectExample : undefined) : currentMaterials
        const current = normalizeIntroductionTiming(settings ? { ...selected, settings } : selected)
        next = change ? removeRetiredSampleInterviews(normalizeIntroductionTiming(change(current))) : current
        if (change || selected !== stored || sample && !saved.result) store.put(next, key)
        changedPreferences = Boolean(change && next.settings !== current.settings)
        if (changedPreferences || !preferences.result && (change || sample)) store.put(next.settings, sharedPreferences)
      } catch (error) {
        reject(error)
        transaction.abort()
      }
    }
    preferences.onsuccess = () => {
      // Existing personal installations kept language and companion inside 'current'.
      if (!preferences.result && sample) {
        const personal = store.get(personalKey)
        personal.onsuccess = () => apply((personal.result as LocalData | undefined)?.settings)
      } else apply(preferences.result)
    }
    transaction.oncomplete = () => {
      if (sample && !change) {
        try {
          relocateIntegratedDrafts(next)
          refreshPendingSampleMotivation(next)
        }
        catch { /* An unreadable tab-local draft must not block opening persistent records. */ }
      }
      resolve(next)
      if (change) {
        try { workspaceChannel()?.postMessage({ sample, preferences: changedPreferences }) }
        catch { /* Tabs still refresh when focused. */ }
      }
    }
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted'))
  })
}

// Calling code that spans an await can bind an origin explicitly, including during a mode switch.
export function readData(sample = readSampleMode(), selectExample: boolean | string = false) { return workspace(sample, undefined, selectExample) }
export function updateData(update: Change, sample = readSampleMode()) { return workspace(sample, update) }
