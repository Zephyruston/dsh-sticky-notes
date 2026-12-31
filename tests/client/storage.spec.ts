import assert from 'node:assert/strict'
import { test, vi } from 'vitest'
import { DECK_STORAGE_KEY, POSITION_STORAGE_KEY, STATE_STORAGE_KEY, serializeDeck, type Note } from '../../src/shared/notes'
import {
  clearDeck,
  clearPosition,
  loadDeck,
  loadPosition,
  loadState,
  markMigrated,
  needsMigration,
  saveDeck,
  savePosition,
  saveState,
} from '../../src/client/storage'

const NOTES: Note[] = [{ id: 'a', category: 'git', title: 'Title', body: 'Body', code: 'git status' }]

test('loadDeck returns null when nothing is stored', () => {
  assert.equal(loadDeck(), null)
})

test('loadDeck returns the stored notes when they parse', () => {
  localStorage.setItem(DECK_STORAGE_KEY, serializeDeck(NOTES))
  assert.deepEqual(loadDeck(), NOTES)
})

test('loadDeck falls back to null for corrupt or unreadable storage', () => {
  localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify({ format: 'dsh-sticky-notes', version: 1, notes: [] }))
  assert.deepEqual(loadDeck(), [])
  localStorage.setItem(DECK_STORAGE_KEY, '{broken')
  assert.equal(loadDeck(), null)
  const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  try {
    assert.equal(loadDeck(), null)
  } finally {
    spy.mockRestore()
  }
})

test('saveDeck persists notes and clearDeck removes them', () => {
  saveDeck(NOTES)
  assert.deepEqual(JSON.parse(localStorage.getItem(DECK_STORAGE_KEY) ?? ''), {
    format: 'dsh-sticky-notes',
    version: 1,
    notes: NOTES,
  })
  clearDeck()
  assert.equal(localStorage.getItem(DECK_STORAGE_KEY), null)
})

test('deck writes swallow storage failures', () => {
  const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  try {
    saveDeck(NOTES)
  } finally {
    setSpy.mockRestore()
  }
  const removeSpy = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  try {
    clearDeck()
  } finally {
    removeSpy.mockRestore()
  }
})

test('loadState returns defaults when nothing valid is stored', () => {
  assert.deepEqual(loadState(), { index: 0, collapsed: false })
  const cases = ['{broken', 'null', '[]', JSON.stringify({ index: -2, collapsed: 'yes' }), JSON.stringify({ index: '3' })]
  for (const raw of cases) {
    localStorage.setItem(STATE_STORAGE_KEY, raw)
    assert.deepEqual(loadState(), { index: 0, collapsed: false })
  }
  const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  try {
    assert.deepEqual(loadState(), { index: 0, collapsed: false })
  } finally {
    spy.mockRestore()
  }
})

test('loadState reads a stored index and collapsed flag', () => {
  localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify({ index: 2.9, collapsed: true }))
  assert.deepEqual(loadState(), { index: 2, collapsed: true })
})

test('saveState stores the state and swallows storage failures', () => {
  saveState({ index: 3, collapsed: true })
  assert.deepEqual(JSON.parse(localStorage.getItem(STATE_STORAGE_KEY) ?? ''), { index: 3, collapsed: true })
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  try {
    saveState({ index: 0, collapsed: false })
  } finally {
    spy.mockRestore()
  }
})

test('tracks the one-time host migration flag', () => {
  assert.equal(needsMigration(), true)
  markMigrated()
  assert.equal(needsMigration(), false)
  const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  try {
    assert.equal(needsMigration(), false)
  } finally {
    getSpy.mockRestore()
  }
  const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  try {
    markMigrated()
  } finally {
    setSpy.mockRestore()
  }
})

test('loadPosition returns null when nothing valid is stored', () => {
  assert.equal(loadPosition(), null)
  const cases = [
    '{broken',
    'null',
    '[]',
    JSON.stringify({ x: '1', y: 2 }),
    JSON.stringify({ x: 1 }),
    JSON.stringify({ x: null, y: 2 }),
    '{"x":1e999,"y":2}',
  ]
  for (const raw of cases) {
    localStorage.setItem(POSITION_STORAGE_KEY, raw)
    assert.equal(loadPosition(), null)
  }
  const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  try {
    assert.equal(loadPosition(), null)
  } finally {
    spy.mockRestore()
  }
})

test('loadPosition reads finite coordinates', () => {
  localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify({ x: 12.5, y: 40 }))
  assert.deepEqual(loadPosition(), { x: 12.5, y: 40 })
})

test('savePosition stores coordinates and clearPosition removes them', () => {
  savePosition({ x: 10, y: 20 })
  assert.deepEqual(JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) ?? ''), { x: 10, y: 20 })
  clearPosition()
  assert.equal(localStorage.getItem(POSITION_STORAGE_KEY), null)
  const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  try {
    savePosition({ x: 0, y: 0 })
  } finally {
    setSpy.mockRestore()
  }
  const removeSpy = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  try {
    clearPosition()
  } finally {
    removeSpy.mockRestore()
  }
})
