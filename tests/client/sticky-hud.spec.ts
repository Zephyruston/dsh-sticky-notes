import assert from 'node:assert/strict'
import { act } from 'react'
import { test, vi } from 'vitest'
import {
  DECK_FORMAT,
  DECK_STORAGE_KEY,
  DECK_VERSION,
  STATE_STORAGE_KEY,
  defaultNotes,
  serializeDeck,
  type Note,
} from '../../src/shared/notes'
import { StickyHud, type LocaleSnapshotLike } from '../../src/client/sticky-hud'
import { HUD_MAX_HEIGHT_VAR, HUD_MIN_HEIGHT, HUD_VIEWPORT_MARGIN } from '../../src/client/position'
import { ensureStyles } from '../../src/client/styles'
import {
  assert as ok,
  chooseFile,
  click,
  createElement,
  InlinePortal,
  mount,
  query,
  selectorOf,
  setValue,
  settle,
  TestApi,
  testTranslator,
} from './harness'

const EN_NOTES = defaultNotes('en')
const EN_TOTAL = EN_NOTES.length
const EN_GIT = EN_NOTES.filter(note => note.category === 'git').length
const EN_GITHUB = EN_NOTES.filter(note => note.category === 'github').length

function hud(options: { locale?: string; api?: TestApi } = {}) {
  const locale = options.locale ?? 'en'
  return createElement(StickyHud, {
    t: testTranslator(),
    useLocale: selectorOf<LocaleSnapshotLike>({ active: locale }),
    useDocumentPortal: () => InlinePortal,
    api: options.api ?? new TestApi(),
  })
}

function seedDeck(notes: Note[]): void {
  localStorage.setItem(DECK_STORAGE_KEY, serializeDeck(notes))
}

function readDeck(): unknown {
  return JSON.parse(localStorage.getItem(DECK_STORAGE_KEY) ?? 'null')
}

function stubClipboard(impl: (text: string) => Promise<void>): () => void {
  const previous = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: impl } })
  return () => {
    if (previous === undefined) Reflect.deleteProperty(navigator, 'clipboard')
    else Object.defineProperty(navigator, 'clipboard', previous)
  }
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const buttons = [...container.querySelectorAll('button')]
  const match = buttons.find(button => button.textContent?.trim() === text)
  ok(match !== undefined, `button "${text}" not found`)
  return match
}

function chipByText(container: HTMLElement, label: string): HTMLButtonElement {
  const chips = [...container.querySelectorAll<HTMLButtonElement>('.dsh-sticky-notes-chip')]
  const match = chips.find(button => button.textContent?.startsWith(label))
  ok(match !== undefined, `chip "${label}" not found`)
  return match
}

function pressedChipText(container: HTMLElement): string | undefined {
  return container.querySelector('.dsh-sticky-notes-segment .dsh-sticky-notes-chip[aria-pressed="true"]')?.textContent ?? undefined
}

function rowAt(container: HTMLElement, index: number): HTMLElement {
  const rows = container.querySelectorAll('.dsh-sticky-notes-row')
  const row = rows[index]
  ok(row !== undefined, `row ${index} not found`)
  return row as HTMLElement
}

test('ensureStyles injects the stylesheet once', () => {
  ensureStyles()
  ensureStyles()
  assert.equal(document.querySelectorAll('style[data-plugin-css="dsh-sticky-notes"]').length, 1)
})

test('ensureStyles keeps the card readable in short viewports', () => {
  ensureStyles()
  const css = document.querySelector('style[data-plugin-css="dsh-sticky-notes"]')?.textContent ?? ''
  assert.ok(css.includes(
    `max-height: min(540px, max(62vh, ${HUD_MIN_HEIGHT}px), calc(100vh - ${HUD_VIEWPORT_MARGIN * 2}px), var(${HUD_MAX_HEIGHT_VAR}, 100vh))`,
  ))
})

test('renders the HUD immediately on mount', async () => {
  const m = await mount(hud())
  assert.notEqual(query(m.container, '.dsh-sticky-notes-root'), null)
  assert.equal(query(m.container, '.dsh-sticky-notes-anchor')?.getAttribute('aria-hidden'), 'true')
  await m.unmount()
})

test('shows the first note in the active language', async () => {
  const m = await mount(hud())
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'One task, one commit')
  assert.match(query(m.container, '.dsh-sticky-notes-note-body')?.textContent ?? '', /small working change/)
  assert.equal(query(m.container, '.dsh-sticky-notes-code pre')?.textContent, 'Commit after each small working change and describe what changed.')
  assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'Git practice')
  assert.equal(query(m.container, '.dsh-sticky-notes-counter')?.textContent, `1 / ${EN_TOTAL}`)
  assert.equal(query(m.container, '.dsh-sticky-notes-copy')?.textContent, 'Copy')
  assert.equal(document.querySelectorAll('style[data-plugin-css="dsh-sticky-notes"]').length, 1)
  await m.rerender(hud({ locale: 'zh' }))
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, '一件事一次提交')
  assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'Git practice')
  await m.unmount()
})

test('navigates notes with wraparound and persists state', async () => {
  const m = await mount(hud())
  await click(buttonByText(m.container, 'Next ›'))
  assert.equal(query(m.container, '.dsh-sticky-notes-counter')?.textContent, `2 / ${EN_TOTAL}`)
  await click(buttonByText(m.container, '‹ Previous'))
  await click(buttonByText(m.container, '‹ Previous'))
  assert.equal(query(m.container, '.dsh-sticky-notes-counter')?.textContent, `${EN_TOTAL} / ${EN_TOTAL}`)
  assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'GitHub collaboration')
  assert.deepEqual(JSON.parse(localStorage.getItem(STATE_STORAGE_KEY) ?? ''), { index: EN_TOTAL - 1, collapsed: false })
  await click(buttonByText(m.container, 'Minimize'))
  assert.equal(query(m.container, '.dsh-sticky-notes-card'), null)
  const pill = query(m.container, '.dsh-sticky-notes-pill')
  ok(pill !== null)
  assert.equal(pill.getAttribute('aria-label'), 'Show tips')
  assert.equal(query(m.container, '.dsh-sticky-notes-pill-count')?.textContent, `${EN_TOTAL}/${EN_TOTAL}`)
  assert.deepEqual(JSON.parse(localStorage.getItem(STATE_STORAGE_KEY) ?? ''), { index: EN_TOTAL - 1, collapsed: true })
  await click(pill)
  assert.notEqual(query(m.container, '.dsh-sticky-notes-card'), null)
  await m.unmount()

  localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify({ index: 2, collapsed: true }))
  const restored = await mount(hud())
  assert.equal(query(restored.container, '.dsh-sticky-notes-pill-count')?.textContent, `3/${EN_TOTAL}`)
  await click(query(restored.container, '.dsh-sticky-notes-pill'))
  assert.equal(query(restored.container, '.dsh-sticky-notes-counter')?.textContent, `3 / ${EN_TOTAL}`)
  await restored.unmount()
})

test('collapsed pill omits the counter for an empty deck', async () => {
  seedDeck([])
  localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify({ index: 0, collapsed: true }))
  const m = await mount(hud())
  assert.equal(query(m.container, '.dsh-sticky-notes-pill-count'), null)
  await m.unmount()
})

test('copy feedback follows the clipboard outcome and resets', async () => {
  vi.useFakeTimers()
  const copied: string[] = []
  let restore = stubClipboard(async (text) => {
    copied.push(text)
  })
  try {
    const m = await mount(hud())
    const copyButton = query(m.container, '.dsh-sticky-notes-copy')
    await click(copyButton)
    await settle()
    assert.deepEqual(copied, ['Commit after each small working change and describe what changed.'])
    assert.equal(copyButton?.textContent, 'Copied')
    await click(buttonByText(m.container, 'Next ›'))
    assert.equal(query(m.container, '.dsh-sticky-notes-copy')?.textContent, 'Copy')
    restore()
    restore = stubClipboard(async () => {
      throw new Error('denied')
    })
    await click(query(m.container, '.dsh-sticky-notes-copy'))
    await settle()
    assert.equal(query(m.container, '.dsh-sticky-notes-copy')?.textContent, 'Copy failed')
    await act(async () => {
      vi.advanceTimersByTime(1600)
    })
    assert.equal(query(m.container, '.dsh-sticky-notes-copy')?.textContent, 'Copy')
    await click(query(m.container, '.dsh-sticky-notes-copy'))
    await settle()
    await m.unmount()
  } finally {
    restore()
    vi.useRealTimers()
  }
})

test('creates the first note from the empty state', async () => {
  seedDeck([])
  const m = await mount(hud())
  assert.match(query(m.container, '.dsh-sticky-notes-empty p')?.textContent ?? '', /No notes yet/)
  assert.equal(query(m.container, '.dsh-sticky-notes-foot'), null)
  await click(buttonByText(m.container, 'Add'))
  assert.match(query(m.container, '.dsh-sticky-notes-label')?.textContent ?? '', /New note/)
  assert.equal(pressedChipText(m.container), 'Git practice')
  await click(buttonByText(m.container, 'Save'))
  assert.equal(query(m.container, '.dsh-sticky-notes-notice-error')?.textContent, 'Please add a title')
  await setValue(query(m.container, '.dsh-sticky-notes-editor input'), 'Only title')
  assert.equal(query(m.container, '.dsh-sticky-notes-notice-error'), null)
  await click(chipByText(m.container, 'GitHub collaboration'))
  assert.equal(pressedChipText(m.container), 'GitHub collaboration')
  await click(buttonByText(m.container, 'Save'))
  const deck = readDeck() as { notes: Note[] }
  assert.equal(deck.notes.length, 1)
  assert.equal(deck.notes[0]?.category, 'github')
  assert.equal(deck.notes[0]?.title, 'Only title')
  assert.equal(deck.notes[0]?.body, '')
  assert.equal(deck.notes[0]?.code, undefined)
  assert.equal(query(m.container, '.dsh-sticky-notes-group-head')?.textContent, 'GitHub collaboration1 notes')
  assert.equal(query(m.container, '.dsh-sticky-notes-row-title')?.textContent, 'Only title')
  assert.equal(query(m.container, '.dsh-sticky-notes-row-body'), null)
  assert.equal(buttonByText(m.container, 'Export').disabled, false)
  await click(buttonByText(m.container, 'Add'))
  assert.equal(pressedChipText(m.container), 'Git practice')
  await click(buttonByText(m.container, 'Cancel'))
  assert.equal(query(m.container, '.dsh-sticky-notes-row-title')?.textContent, 'Only title')
  await click(query(m.container, '.dsh-sticky-notes-row-main'))
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Only title')
  assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'GitHub collaboration')
  assert.equal(query(m.container, '.dsh-sticky-notes-note-body'), null)
  assert.equal(query(m.container, '.dsh-sticky-notes-code'), null)
  assert.equal(buttonByText(m.container, '‹ Previous').disabled, true)
  assert.equal(buttonByText(m.container, 'Next ›').disabled, true)
  await m.unmount()
})

test('lists notes grouped by category and filters them', async () => {
  const m = await mount(hud())
  await click(buttonByText(m.container, 'All notes'))
  assert.equal(query(m.container, '.dsh-sticky-notes-count')?.textContent, `${EN_TOTAL} notes`)
  assert.deepEqual(
    [...m.container.querySelectorAll('.dsh-sticky-notes-group-head')].map(head => head.textContent),
    [`Git practice${EN_GIT} notes`, `GitHub collaboration${EN_GITHUB} notes`],
  )
  assert.equal(chipByText(m.container, 'All').textContent, `All${EN_TOTAL}`)
  assert.equal(chipByText(m.container, 'Git practice').textContent, `Git practice${EN_GIT}`)
  assert.equal(chipByText(m.container, 'GitHub collaboration').textContent, `GitHub collaboration${EN_GITHUB}`)
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, EN_TOTAL)
  assert.equal(rowAt(m.container, 0).querySelector('.dsh-sticky-notes-row-title')?.textContent, 'One task, one commit')
  assert.notEqual(rowAt(m.container, 0).querySelector('.dsh-sticky-notes-row-body')?.textContent, '')
  assert.equal(buttonByText(m.container, 'Restore defaults').disabled, true)

  await click(chipByText(m.container, 'GitHub collaboration'))
  assert.equal(chipByText(m.container, 'GitHub collaboration').getAttribute('aria-pressed'), 'true')
  assert.equal(chipByText(m.container, 'All').getAttribute('aria-pressed'), 'false')
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, EN_GITHUB)
  assert.deepEqual(
    [...m.container.querySelectorAll('.dsh-sticky-notes-group-head')].map(head => head.textContent),
    [`GitHub collaboration${EN_GITHUB} notes`],
  )
  assert.equal(rowAt(m.container, 0).querySelector('.dsh-sticky-notes-row-title')?.textContent, 'Fork first, then clone your fork')

  await click(chipByText(m.container, 'Git practice'))
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, EN_GIT)
  assert.deepEqual(
    [...m.container.querySelectorAll('.dsh-sticky-notes-group-head')].map(head => head.textContent),
    [`Git practice${EN_GIT} notes`],
  )

  await click(chipByText(m.container, 'All'))
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, EN_TOTAL)

  await click(chipByText(m.container, 'GitHub collaboration'))
  await click(rowAt(m.container, 0).querySelector('.dsh-sticky-notes-row-main'))
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Fork first, then clone your fork')
  assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'GitHub collaboration')
  assert.equal(query(m.container, '.dsh-sticky-notes-counter')?.textContent, `${EN_GIT + 1} / ${EN_TOTAL}`)
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(m.container, 'Back'))
  assert.equal(query(m.container, '.dsh-sticky-notes-counter')?.textContent, `${EN_GIT + 1} / ${EN_TOTAL}`)
  await m.unmount()
})

test('filters to an empty category and adds a note in that category', async () => {
  seedDeck([{ id: 'g', category: 'git', title: 'Git only', body: 'Body' }])
  const m = await mount(hud())
  await click(buttonByText(m.container, 'All notes'))
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-group').length, 1)
  await click(chipByText(m.container, 'GitHub collaboration'))
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, 0)
  assert.match(query(m.container, '.dsh-sticky-notes-empty-text')?.textContent ?? '', /No notes yet/)
  await click(buttonByText(m.container, 'Add'))
  assert.equal(pressedChipText(m.container), 'GitHub collaboration')
  await setValue(query(m.container, '.dsh-sticky-notes-editor input'), 'From filter')
  await click(buttonByText(m.container, 'Save'))
  const deck = readDeck() as { notes: Note[] }
  assert.equal(deck.notes.length, 2)
  assert.equal(deck.notes[1]?.category, 'github')
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, 1)
  assert.equal(query(m.container, '.dsh-sticky-notes-group-head')?.textContent, 'GitHub collaboration1 notes')
  await m.unmount()
})

test('edits and deletes notes with inline confirmation', async () => {
  seedDeck([
    { id: 'a', category: 'git', title: 'Alpha', body: '', code: 'git status' },
    { id: 'b', category: 'git', title: 'Beta', body: 'Body B' },
  ])
  const m = await mount(hud())
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Alpha')
  assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'Git practice')
  assert.equal(query(m.container, '.dsh-sticky-notes-note-body'), null)
  assert.equal(query(m.container, '.dsh-sticky-notes-code pre')?.textContent, 'git status')
  await click(buttonByText(m.container, 'All notes'))
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-group').length, 1)
  assert.equal(rowAt(m.container, 0).querySelector('.dsh-sticky-notes-row-body'), null)
  assert.equal(rowAt(m.container, 1).querySelector('.dsh-sticky-notes-row-body')?.textContent, 'Body B')
  await click(buttonByText(rowAt(m.container, 1), 'Edit'))
  assert.match(query(m.container, '.dsh-sticky-notes-label')?.textContent ?? '', /Edit note/)
  assert.equal(pressedChipText(m.container), 'Git practice')
  const inputs = m.container.querySelectorAll('.dsh-sticky-notes-editor input')
  const areas = m.container.querySelectorAll('.dsh-sticky-notes-editor textarea')
  assert.equal((inputs[0] as HTMLInputElement).value, 'Beta')
  assert.equal((areas[0] as HTMLTextAreaElement).value, 'Body B')
  assert.equal((areas[1] as HTMLTextAreaElement).value, '')
  await setValue(inputs[0] ?? null, 'Beta 2')
  await setValue(areas[0] ?? null, 'Body B2')
  await setValue(areas[1] ?? null, 'git push')
  await click(chipByText(m.container, 'GitHub collaboration'))
  await click(buttonByText(m.container, 'Save'))
  await settle()
  const saved = readDeck() as { notes: Note[] }
  assert.deepEqual(saved.notes, [
    { id: 'a', category: 'git', title: 'Alpha', body: '', code: 'git status' },
    { id: 'b', category: 'github', title: 'Beta 2', body: 'Body B2', code: 'git push' },
  ])
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-group').length, 2)
  assert.equal(rowAt(m.container, 1).querySelector('.dsh-sticky-notes-row-title')?.textContent, 'Beta 2')
  assert.equal(rowAt(m.container, 1).querySelector('.dsh-sticky-notes-row-body')?.textContent, 'Body B2')
  await click(buttonByText(rowAt(m.container, 0), 'Edit'))
  assert.equal(pressedChipText(m.container), 'Git practice')
  assert.equal((m.container.querySelectorAll('.dsh-sticky-notes-editor textarea')[1] as HTMLTextAreaElement).value, 'git status')
  await click(m.container.querySelector('.dsh-sticky-notes-head .dsh-sticky-notes-ghost'))
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Alpha')
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(rowAt(m.container, 1), 'Delete'))
  await click(buttonByText(rowAt(m.container, 1), 'Cancel'))
  assert.equal(buttonByText(rowAt(m.container, 1), 'Delete').disabled, false)
  await click(buttonByText(rowAt(m.container, 1), 'Delete'))
  await click(buttonByText(rowAt(m.container, 1), 'Confirm delete'))
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, 1)
  assert.equal((readDeck() as { notes: Note[] }).notes.length, 1)
  await m.unmount()
})

test('restores default notes after confirmation', async () => {
  seedDeck([{ id: 'custom', category: 'github', title: 'Custom', body: 'Custom body' }])
  const api = new TestApi()
  const m = await mount(hud({ api }))
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(m.container, 'Restore defaults'))
  assert.equal(buttonByText(m.container, 'Confirm restore').textContent, 'Confirm restore')
  await click(buttonByText(m.container, 'Cancel'))
  assert.equal(buttonByText(m.container, 'Restore defaults').textContent, 'Restore defaults')
  await click(buttonByText(m.container, 'Restore defaults'))
  await click(buttonByText(m.container, 'Confirm restore'))
  assert.equal(query(m.container, '.dsh-sticky-notes-notice')?.textContent, 'Default notes restored')
  assert.equal(query(m.container, '.dsh-sticky-notes-notice')?.getAttribute('role'), 'status')
  assert.equal(localStorage.getItem(DECK_STORAGE_KEY), null)
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, EN_TOTAL)
  assert.equal(buttonByText(m.container, 'Restore defaults').disabled, true)
  await settle()
  assert.equal(api.resets, 1)
  await m.unmount()
})

test('exports the current deck as a JSON file', async () => {
  seedDeck([{ id: 'a', category: 'github', title: 'Alpha', body: 'Body', code: 'git status' }])
  const blobs: Blob[] = []
  const clicks: Array<{ download: string; href: string }> = []
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL
  const originalClick = HTMLAnchorElement.prototype.click
  URL.createObjectURL = (blob: Blob | MediaSource) => {
    blobs.push(blob as Blob)
    return 'blob:deck'
  }
  URL.revokeObjectURL = () => {}
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    clicks.push({ download: this.download, href: this.href })
  }
  try {
    const m = await mount(hud())
    await click(buttonByText(m.container, 'All notes'))
    await click(buttonByText(m.container, 'Export'))
    await settle()
    assert.equal(query(m.container, '.dsh-sticky-notes-notice')?.textContent, 'Exported notes file')
    assert.equal(clicks.length, 1)
    assert.deepEqual(clicks[0], { download: 'dsh-sticky-notes.json', href: 'blob:deck' })
    assert.deepEqual(JSON.parse(await (blobs[0] as Blob).text()), {
      format: DECK_FORMAT,
      version: DECK_VERSION,
      notes: [{ id: 'a', category: 'github', title: 'Alpha', body: 'Body', code: 'git status' }],
    })
    await m.unmount()
  } finally {
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
    HTMLAnchorElement.prototype.click = originalClick
  }
})

test('imports decks from files and reports validation errors', async () => {
  const m = await mount(hud())
  await click(buttonByText(m.container, 'All notes'))
  const input = query(m.container, 'input[type="file"]')
  ok(input !== null)
  await chooseFile(input, null)
  assert.equal(query(m.container, '.dsh-sticky-notes-notice'), null)
  await chooseFile(input, new File(['{broken'], 'bad.json'))
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-notice-error')?.textContent, 'Import failed: the file is not valid JSON.')
  assert.equal(query(m.container, '.dsh-sticky-notes-notice-error')?.getAttribute('role'), 'alert')
  await chooseFile(input, new File([JSON.stringify({ format: 'other' })], 'other.json'))
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-notice-error')?.textContent, 'Import failed: this is not a sticky-notes export file.')
  await chooseFile(input, new File([JSON.stringify({ format: DECK_FORMAT, version: DECK_VERSION, notes: [{ title: '' }] })], 'note.json'))
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-notice-error')?.textContent, 'Import failed: a note in the file is malformed.')
  const unreadable = new File(['ignored'], 'unreadable.json')
  Object.defineProperty(unreadable, 'text', {
    value: async () => {
      throw new Error('unreadable')
    },
  })
  await chooseFile(input, unreadable)
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-notice-error')?.textContent, 'Import failed: could not read this file.')
  const payload = {
    format: DECK_FORMAT,
    version: DECK_VERSION,
    notes: [
      { id: 'shared-1', category: 'git', title: 'Shared one', body: 'First body', code: 'git status' },
      { id: 'shared-2', category: 'github', title: 'Shared two', body: 'Second body' },
    ],
  }
  await chooseFile(input, new File([JSON.stringify(payload)], 'deck.json'))
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-notice')?.textContent, 'Imported 2 notes')
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, 2)
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-group').length, 2)
  assert.deepEqual(readDeck(), payload)
  await m.unmount()
})

test('empty deck disables export and offers adding from the list', async () => {
  seedDeck([])
  const m = await mount(hud())
  await click(buttonByText(m.container, 'All notes'))
  assert.match(query(m.container, '.dsh-sticky-notes-empty-text')?.textContent ?? '', /No notes yet/)
  assert.equal(buttonByText(m.container, 'Export').disabled, true)
  await click(buttonByText(m.container, 'Add'))
  assert.match(query(m.container, '.dsh-sticky-notes-label')?.textContent ?? '', /New note/)
  await m.unmount()
})

test('loads a stored deck from the host and saves edits back', async () => {
  const hostNote: Note = { id: 'host-1', category: 'other', title: 'Host tip', body: 'From host' }
  const api = new TestApi()
  api.deck = { stored: true, notes: [hostNote] }
  const m = await mount(hud({ api }))
  await settle()
  assert.deepEqual(api.loads, ['en'])
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Host tip')
  assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'Other tips')
  assert.deepEqual((readDeck() as { notes: Note[] }).notes, [hostNote])
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(m.container, 'Add'))
  await setValue(query(m.container, '.dsh-sticky-notes-editor input'), 'Local tip')
  await setValue(query(m.container, '.dsh-sticky-notes-editor textarea'), 'Local body')
  await click(buttonByText(m.container, 'Save'))
  await settle()
  assert.equal(api.saves.length, 1)
  assert.deepEqual(api.saves[0]?.map(note => note.title), ['Host tip', 'Local tip'])
  await m.unmount()
})

test('refreshes changed host notes on focus without jumping away', async () => {
  const api = new TestApi()
  api.deck = {
    stored: true,
    notes: [
      { id: 'a', category: 'git', title: 'First', body: 'Body A' },
      { id: 'b', category: 'git', title: 'Second', body: 'Body B' },
    ],
  }
  const m = await mount(hud({ api }))
  await settle()
  await click(buttonByText(m.container, 'Next ›'))
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Second')
  api.deck = {
    stored: true,
    notes: [
      { id: 'a', category: 'git', title: 'First', body: 'Body A' },
      { id: 'b', category: 'git', title: 'Second edited', body: 'Body B' },
    ],
  }
  await act(async () => {
    window.dispatchEvent(new Event('focus'))
  })
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Second edited')
  assert.equal(query(m.container, '.dsh-sticky-notes-counter')?.textContent, '2 / 2')
  const loads = api.loads.length
  await act(async () => {
    window.dispatchEvent(new Event('focus'))
  })
  await settle()
  assert.equal(api.loads.length, loads + 1)
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Second edited')
  await m.unmount()
})

test('polls the host and jumps to a note written by the AI', async () => {
  vi.useFakeTimers()
  const api = new TestApi()
  try {
    const m = await mount(hud({ api }))
    await settle()
    assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'One task, one commit')
    const aiNote: Note = { id: 'ai-1', category: 'other', title: 'AI reminder', body: 'Remember to stretch.' }
    api.deck = { stored: true, notes: [...defaultNotes('en'), aiNote] }
    await act(async () => {
      vi.advanceTimersByTime(3000)
    })
    await settle()
    assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'AI reminder')
    assert.equal(query(m.container, '.dsh-sticky-notes-tag')?.textContent, 'Other tips')
    assert.equal(query(m.container, '.dsh-sticky-notes-counter')?.textContent, `${EN_TOTAL + 1} / ${EN_TOTAL + 1}`)
    await m.unmount()
  } finally {
    vi.useRealTimers()
  }
})

test('returns to built-in defaults when the host deck is cleared', async () => {
  const api = new TestApi()
  api.deck = { stored: true, notes: [{ id: 'x', category: 'git', title: 'Custom', body: 'Body' }] }
  const m = await mount(hud({ api }))
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Custom')
  api.deck = { stored: false, notes: [] }
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'One task, one commit')
  assert.equal(localStorage.getItem(DECK_STORAGE_KEY), null)
  await m.unmount()
})

test('migrates a cached localStorage deck to the host on first load', async () => {
  const cached: Note[] = [{ id: 'old', category: 'git', title: 'Old local', body: 'Cached' }]
  seedDeck(cached)
  const api = new TestApi()
  const m = await mount(hud({ api }))
  await settle()
  assert.equal(api.saves.length, 1)
  assert.deepEqual(api.saves[0], cached)
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Old local')
  await m.unmount()
})

test('retries migrating the local deck after a host failure', async () => {
  const cached: Note[] = [{ id: 'old', category: 'git', title: 'Old local', body: 'Cached' }]
  seedDeck(cached)
  const api = new TestApi()
  api.failSave = true
  const m = await mount(hud({ api }))
  await settle()
  assert.equal(api.saves.length, 0)
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Old local')
  api.failSave = false
  await act(async () => {
    window.dispatchEvent(new Event('focus'))
  })
  await settle()
  assert.equal(api.saves.length, 1)
  await m.unmount()
})

test('keeps the local cache when the host cannot be reached', async () => {
  const cached: Note[] = [{ id: 'old', category: 'git', title: 'Old local', body: 'Cached' }]
  seedDeck(cached)
  const api = new TestApi()
  api.failLoad = true
  const m = await mount(hud({ api }))
  await settle()
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'Old local')
  await m.unmount()
})

test('keeps local changes when saving to the host fails', async () => {
  const api = new TestApi()
  api.deck = { stored: true, notes: [{ id: 'a', category: 'git', title: 'Alpha', body: 'Body' }] }
  const m = await mount(hud({ api }))
  await settle()
  api.failSave = true
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(m.container, 'Add'))
  await setValue(query(m.container, '.dsh-sticky-notes-editor input'), 'Kept locally')
  await setValue(query(m.container, '.dsh-sticky-notes-editor textarea'), 'Body')
  await click(buttonByText(m.container, 'Save'))
  await settle()
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, 2)
  assert.equal((readDeck() as { notes: Note[] }).notes.length, 2)
  await act(async () => {
    window.dispatchEvent(new Event('focus'))
  })
  await settle()
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, 2)
  await m.unmount()
})

test('keeps restored defaults locally when resetting the host fails', async () => {
  const api = new TestApi()
  api.deck = { stored: true, notes: [{ id: 'a', category: 'git', title: 'Alpha', body: 'Body' }] }
  api.failReset = true
  const m = await mount(hud({ api }))
  await settle()
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(m.container, 'Restore defaults'))
  await click(buttonByText(m.container, 'Confirm restore'))
  await settle()
  assert.equal(api.resets, 1)
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, EN_TOTAL)
  assert.equal(localStorage.getItem(DECK_STORAGE_KEY), null)
  await m.unmount()
})

test('ignores a save failure after a newer save was queued', async () => {
  const api = new TestApi()
  api.deck = { stored: true, notes: [] }
  const calls: Array<{ notes: Note[]; resolve: () => void; reject: (error: Error) => void }> = []
  api.save = notes => new Promise<void>((resolve, reject) => {
    calls.push({ notes, resolve, reject })
  })
  const m = await mount(hud({ api }))
  await settle()
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(m.container, 'Add'))
  await setValue(query(m.container, '.dsh-sticky-notes-editor input'), 'First')
  await setValue(query(m.container, '.dsh-sticky-notes-editor textarea'), 'Body')
  await click(buttonByText(m.container, 'Save'))
  await settle()
  assert.equal(calls.length, 1)
  await click(buttonByText(m.container, 'Add'))
  await setValue(query(m.container, '.dsh-sticky-notes-editor input'), 'Second')
  await setValue(query(m.container, '.dsh-sticky-notes-editor textarea'), 'Body')
  await click(buttonByText(m.container, 'Save'))
  await settle()
  const first = calls[0]
  assert.ok(first !== undefined)
  await act(async () => {
    first.reject(new Error('failed'))
  })
  await settle()
  assert.equal(calls.length, 2)
  const second = calls[1]
  assert.ok(second !== undefined)
  await act(async () => {
    second.resolve()
  })
  await settle()
  assert.equal(m.container.querySelectorAll('.dsh-sticky-notes-row').length, 2)
  await m.unmount()
})

test('ignores a reset failure after a newer local change', async () => {
  const api = new TestApi()
  api.deck = { stored: true, notes: [{ id: 'a', category: 'git', title: 'Alpha', body: 'Body' }] }
  let rejectReset: ((error: Error) => void) | undefined
  api.reset = () => new Promise<void>((_resolve, reject) => {
    rejectReset = reject
  })
  const m = await mount(hud({ api }))
  await settle()
  await click(buttonByText(m.container, 'All notes'))
  await click(buttonByText(m.container, 'Restore defaults'))
  await click(buttonByText(m.container, 'Confirm restore'))
  await settle()
  assert.ok(rejectReset !== undefined)
  await click(buttonByText(m.container, 'Add'))
  await setValue(query(m.container, '.dsh-sticky-notes-editor input'), 'After restore')
  await setValue(query(m.container, '.dsh-sticky-notes-editor textarea'), 'Body')
  await click(buttonByText(m.container, 'Save'))
  await settle()
  await act(async () => {
    rejectReset?.(new Error('reset failed'))
  })
  await settle()
  assert.ok(m.container.querySelectorAll('.dsh-sticky-notes-row').length > 0)
  await m.unmount()
})

test('clears a stale local cache instead of re-migrating after host sync is established', async () => {
  const cached: Note[] = [{ id: 'old', category: 'git', title: 'Old local', body: 'Cached' }]
  seedDeck(cached)
  localStorage.setItem('dsh-sticky-notes:host-sync:v1', '1')
  const api = new TestApi()
  const m = await mount(hud({ api }))
  await settle()
  assert.equal(api.saves.length, 0)
  assert.equal(query(m.container, '.dsh-sticky-notes-note-title')?.textContent, 'One task, one commit')
  assert.equal(localStorage.getItem(DECK_STORAGE_KEY), null)
  await m.unmount()
})
