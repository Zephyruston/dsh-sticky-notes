import assert from 'node:assert/strict'
import { act } from 'react'
import { test, vi } from 'vitest'
import { POSITION_STORAGE_KEY, STATE_STORAGE_KEY } from '../../src/shared/notes'
import { HUD_MAX_HEIGHT_VAR, HUD_MIN_HEIGHT } from '../../src/client/position'
import { StickyHud, type LocaleSnapshotLike } from '../../src/client/sticky-hud'
import {
  assert as ok,
  click,
  createElement,
  InlinePortal,
  mount,
  pointer,
  query,
  rect,
  selectorOf,
  stubRects,
  TestApi,
  testTranslator,
} from './harness'

function hud(options: { locale?: string; api?: TestApi } = {}) {
  const locale = options.locale ?? 'en'
  return createElement(StickyHud, {
    t: testTranslator(),
    useLocale: selectorOf<LocaleSnapshotLike>({ active: locale }),
    useDocumentPortal: () => InlinePortal,
    api: options.api ?? new TestApi(),
  })
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const buttons = [...container.querySelectorAll('button')]
  const match = buttons.find(button => button.textContent?.trim() === text)
  ok(match !== undefined, `button "${text}" not found`)
  return match
}

function styleOf(container: HTMLElement): { left: string; top: string } {
  const root = query(container, '.dsh-sticky-notes-root')
  ok(root instanceof HTMLElement, 'HUD root is missing')
  return { left: root.style.left, top: root.style.top }
}

function defaultHudPosition(): { x: number; y: number } {
  return {
    x: Math.min(624, Math.max(8, window.innerWidth - 368)),
    y: Math.min(388, Math.max(8, window.innerHeight - 208)),
  }
}

function seatStubs() {
  const stubs = {
    root: { width: 360, height: 200 },
    anchor: { left: 300, top: 600, width: 700, height: 0 },
    seat: { left: 300, top: 600, width: 700, height: 150 },
  }
  const restore = stubRects(stubs)
  return { stubs, restore }
}

async function mountInSeat(options: { locale?: string; api?: TestApi } = {}) {
  const host = document.createElement('div')
  host.setAttribute('data-composer-seat', '')
  document.body.appendChild(host)
  const mounted = await mount(hud(options), host)
  return { host, mounted }
}

test('places the HUD above the composer and resets to the default position', async () => {
  const { restore } = seatStubs()
  const { host, mounted: m } = await mountInSeat()
  try {
    const expected = defaultHudPosition()
    assert.deepEqual(styleOf(m.container), { left: `${expected.x}px`, top: `${expected.y}px` })
    const label = query(m.container, '.dsh-sticky-notes-label')
    const down = await pointer(label, 'pointerdown', { clientX: 100, clientY: 100 })
    assert.equal(down.defaultPrevented, true)
    await pointer(window, 'pointermove', { clientX: 50, clientY: 80 })
    await pointer(window, 'pointerup', { clientX: 50, clientY: 80 })
    assert.deepEqual(styleOf(m.container), { left: `${expected.x - 50}px`, top: `${expected.y - 20}px` })
    assert.deepEqual(JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) ?? 'null'), {
      x: expected.x - 50,
      y: expected.y - 20,
    })
    await click(buttonByText(m.container, 'Reset position'))
    assert.equal(localStorage.getItem(POSITION_STORAGE_KEY), null)
    assert.deepEqual(styleOf(m.container), { left: `${expected.x}px`, top: `${expected.y}px` })
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('clamps a stored position into the viewport and clears the composer', async () => {
  const { restore } = seatStubs()
  localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify({ x: 500, y: 700 }))
  const { host, mounted: m } = await mountInSeat()
  try {
    assert.deepEqual(styleOf(m.container), { left: '500px', top: '388px' })
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('clamps a stored horizontal position into the viewport', async () => {
  const { restore } = seatStubs()
  localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify({ x: 2000, y: 100 }))
  const { host, mounted: m } = await mountInSeat()
  try {
    assert.deepEqual(styleOf(m.container), { left: `${window.innerWidth - 368}px`, top: '100px' })
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('keeps a stored position that is already valid', async () => {
  const { restore } = seatStubs()
  const expected = defaultHudPosition()
  localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(expected))
  const { host, mounted: m } = await mountInSeat()
  try {
    assert.deepEqual(styleOf(m.container), { left: `${expected.x}px`, top: `${expected.y}px` })
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('drags the HUD within the viewport and avoids the composer', async () => {
  const { restore } = seatStubs()
  const { host, mounted: m } = await mountInSeat()
  try {
    const expected = defaultHudPosition()
    await pointer(window, 'pointermove', { clientX: 10, clientY: 10 })
    await pointer(window, 'pointerup', { clientX: 10, clientY: 10 })
    assert.equal(localStorage.getItem(POSITION_STORAGE_KEY), null)
    const label = query(m.container, '.dsh-sticky-notes-label')
    await pointer(label, 'pointerdown', { clientX: 100, clientY: 100, pointerId: 7 })
    await pointer(window, 'pointermove', { clientX: 101, clientY: 101, pointerId: 7 })
    await pointer(window, 'pointermove', { clientX: 100, clientY: 100, pointerId: 99 })
    await pointer(window, 'pointerup', { clientX: 100, clientY: 100, pointerId: 99 })
    assert.deepEqual(styleOf(m.container), { left: `${expected.x}px`, top: `${expected.y}px` })
    await pointer(window, 'pointermove', { clientX: 6000, clientY: 6000, pointerId: 7 })
    await pointer(window, 'pointermove', { clientX: 6000, clientY: 6000, pointerId: 7 })
    await pointer(window, 'pointerup', { clientX: 6000, clientY: 6000, pointerId: 7 })
    assert.deepEqual(styleOf(m.container), { left: `${window.innerWidth - 368}px`, top: '388px' })
    assert.deepEqual(JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) ?? 'null'), {
      x: window.innerWidth - 368,
      y: 388,
    })
    await pointer(label, 'pointerdown', { clientX: 100, clientY: 100 })
    await pointer(window, 'pointermove', { clientX: -6000, clientY: -6000 })
    await pointer(window, 'pointercancel', { clientX: -6000, clientY: -6000 })
    assert.deepEqual(styleOf(m.container), { left: '8px', top: '8px' })
    assert.deepEqual(JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) ?? 'null'), { x: 8, y: 8 })
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('ignores secondary mouse buttons and accepts non-mouse pointers', async () => {
  const { restore } = seatStubs()
  const { host, mounted: m } = await mountInSeat()
  try {
    const expected = defaultHudPosition()
    const label = query(m.container, '.dsh-sticky-notes-label')
    await pointer(label, 'pointerdown', { clientX: 100, clientY: 100, button: 2 })
    await pointer(window, 'pointermove', { clientX: 0, clientY: 0 })
    await pointer(window, 'pointerup', { clientX: 0, clientY: 0 })
    assert.deepEqual(styleOf(m.container), { left: `${expected.x}px`, top: `${expected.y}px` })
    assert.equal(localStorage.getItem(POSITION_STORAGE_KEY), null)
    await pointer(label, 'pointerdown', { clientX: 100, clientY: 100, pointerType: 'touch' })
    await pointer(window, 'pointermove', { clientX: 50, clientY: 50, pointerType: 'touch' })
    await pointer(window, 'pointerup', { clientX: 50, clientY: 50, pointerType: 'touch' })
    assert.deepEqual(styleOf(m.container), { left: `${expected.x - 50}px`, top: `${expected.y - 50}px` })
    assert.deepEqual(JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) ?? 'null'), {
      x: expected.x - 50,
      y: expected.y - 50,
    })
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('starts a drag only from the header or the collapsed pill', async () => {
  const { restore } = seatStubs()
  const { host, mounted: m } = await mountInSeat()
  try {
    const expected = defaultHudPosition()
    const minimize = buttonByText(m.container, 'Minimize')
    await pointer(minimize, 'pointerdown', { clientX: 100, clientY: 100 })
    await pointer(window, 'pointermove', { clientX: 0, clientY: 0 })
    await pointer(window, 'pointerup', { clientX: 0, clientY: 0 })
    assert.deepEqual(styleOf(m.container), { left: `${expected.x}px`, top: `${expected.y}px` })
    assert.equal(localStorage.getItem(POSITION_STORAGE_KEY), null)
    const body = query(m.container, '.dsh-sticky-notes-body')
    await pointer(body, 'pointerdown', { clientX: 100, clientY: 100 })
    await pointer(window, 'pointermove', { clientX: 0, clientY: 0 })
    await pointer(window, 'pointerup', { clientX: 0, clientY: 0 })
    assert.equal(localStorage.getItem(POSITION_STORAGE_KEY), null)
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('the collapsed pill drags without expanding and still clicks to expand', async () => {
  const { restore } = seatStubs()
  const { host, mounted: m } = await mountInSeat()
  try {
    const expected = defaultHudPosition()
    await click(buttonByText(m.container, 'Minimize'))
    let pill = query(m.container, '.dsh-sticky-notes-pill')
    ok(pill !== null)
    await pointer(pill, 'pointerup', { button: 2 })
    assert.equal(query(m.container, '.dsh-sticky-notes-card'), null)
    await pointer(pill, 'pointerup', { button: 0 })
    assert.equal(query(m.container, '.dsh-sticky-notes-card'), null)
    await pointer(pill, 'pointerdown', { button: 0 })
    await pointer(pill, 'pointerup', { button: 0 })
    assert.notEqual(query(m.container, '.dsh-sticky-notes-card'), null)
    await click(buttonByText(m.container, 'Minimize'))
    pill = query(m.container, '.dsh-sticky-notes-pill')
    ok(pill !== null)
    await pointer(pill, 'pointerdown', { clientX: 100, clientY: 100, pointerId: 5 })
    await pointer(window, 'pointermove', { clientX: 50, clientY: 60, pointerId: 5 })
    await pointer(pill, 'pointerup', { clientX: 50, clientY: 60, pointerId: 5, button: 0 })
    assert.equal(query(m.container, '.dsh-sticky-notes-card'), null)
    assert.deepEqual(JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) ?? 'null'), {
      x: expected.x - 50,
      y: expected.y - 40,
    })
    await click(pill, 1)
    assert.equal(query(m.container, '.dsh-sticky-notes-card'), null)
    await pointer(pill, 'pointerdown', { clientX: 100, clientY: 100 })
    await pointer(pill, 'pointerup', { clientX: 100, clientY: 100 })
    assert.notEqual(query(m.container, '.dsh-sticky-notes-card'), null)
    await click(buttonByText(m.container, 'Minimize'))
    pill = query(m.container, '.dsh-sticky-notes-pill')
    ok(pill !== null)
    await click(pill)
    assert.notEqual(query(m.container, '.dsh-sticky-notes-card'), null)
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('expands the collapsed pill and caps the card above the composer input in a short viewport', async () => {
  const stubs = {
    root: { width: 360, height: 26 },
    anchor: { left: 300, top: 131, width: 700, height: 0 },
    seat: { left: 300, top: 31, width: 700, height: 248 },
  }
  const restore = stubRects(stubs)
  const { host, mounted: m } = await mountInSeat()
  try {
    await click(buttonByText(m.container, 'Minimize'))
    const pill = query(m.container, '.dsh-sticky-notes-pill')
    ok(pill !== null)
    await click(pill)
    assert.notEqual(query(m.container, '.dsh-sticky-notes-card'), null)
    const root = query(m.container, '.dsh-sticky-notes-root')
    ok(root instanceof HTMLElement)
    assert.equal(root.style.getPropertyValue(HUD_MAX_HEIGHT_VAR), `${HUD_MIN_HEIGHT}px`)
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('caps the expanded card above the composer input instead of the hero', async () => {
  const stubs = {
    root: { width: 360, height: 200 },
    anchor: { left: 300, top: 300, width: 700, height: 0 },
    seat: { left: 300, top: 31, width: 700, height: 248 },
  }
  const restore = stubRects(stubs)
  const { host, mounted: m } = await mountInSeat()
  try {
    await click(buttonByText(m.container, 'Minimize'))
    const pill = query(m.container, '.dsh-sticky-notes-pill')
    ok(pill !== null)
    await click(pill)
    const root = query(m.container, '.dsh-sticky-notes-root')
    ok(root instanceof HTMLElement)
    assert.equal(root.style.getPropertyValue(HUD_MAX_HEIGHT_VAR), '280px')
  } finally {
    restore()
    await m.unmount()
    host.remove()
  }
})

test('keeps the HUD inside the viewport when the window resizes', async () => {
  const { restore } = seatStubs()
  const { host, mounted: m } = await mountInSeat()
  const width = window.innerWidth
  const height = window.innerHeight
  try {
    const label = query(m.container, '.dsh-sticky-notes-label')
    await pointer(label, 'pointerdown', { clientX: 100, clientY: 100 })
    await pointer(window, 'pointermove', { clientX: 10000, clientY: 10000 })
    await pointer(window, 'pointerup', { clientX: 10000, clientY: 10000 })
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 500 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 400 })
    await act(async () => {
      window.dispatchEvent(new Event('resize'))
    })
    assert.deepEqual(styleOf(m.container), { left: '132px', top: '192px' })
  } finally {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
    restore()
    await m.unmount()
    host.remove()
  }
})

test('returns the collapsed pill to its original position after expanding and collapsing', async () => {
  localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify({ index: 0, collapsed: true }))
  const original = HTMLElement.prototype.getBoundingClientRect
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
    if (this.classList.contains('dsh-sticky-notes-root')) {
      const collapsed = this.querySelector('.dsh-sticky-notes-pill') !== null
      return rect(collapsed ? { width: 180, height: 26 } : { width: 360, height: 200 })
    }
    if (this.classList.contains('dsh-sticky-notes-anchor')) return rect({ left: 300, top: 600, width: 700, height: 0 })
    if (this.hasAttribute('data-composer-seat')) return rect({ left: 300, top: 600, width: 700, height: 150 })
    return rect()
  }
  const { host, mounted: m } = await mountInSeat()
  try {
    assert.deepEqual(styleOf(m.container), { left: '804px', top: '562px' })
    const pill = query(m.container, '.dsh-sticky-notes-pill')
    ok(pill !== null)
    await pointer(pill, 'pointerdown', { button: 0 })
    await pointer(pill, 'pointerup', { button: 0 })
    assert.notEqual(query(m.container, '.dsh-sticky-notes-card'), null)
    assert.deepEqual(styleOf(m.container), { left: '624px', top: '388px' })
    await click(buttonByText(m.container, 'Minimize'))
    assert.deepEqual(styleOf(m.container), { left: '804px', top: '562px' })
  } finally {
    HTMLElement.prototype.getBoundingClientRect = original
    await m.unmount()
    host.remove()
  }
})

test('re-measures when observed geometry changes', async () => {
  const callbacks: ResizeObserverCallback[] = []
  const observed: Element[] = []
  let disconnected = false
  class MockResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      callbacks.push(callback)
    }
    observe(target: Element): void {
      observed.push(target)
    }
    unobserve(): void {}
    disconnect(): void {
      disconnected = true
    }
  }
  vi.stubGlobal('ResizeObserver', MockResizeObserver)
  const { stubs, restore } = seatStubs()
  const { host, mounted: m } = await mountInSeat()
  try {
    assert.equal(observed.length, 3)
    stubs.seat = { left: 300, top: 300, width: 700, height: 150 }
    await act(async () => {
      callbacks[0]?.([], {} as ResizeObserver)
    })
    assert.deepEqual(styleOf(m.container), { left: `${defaultHudPosition().x}px`, top: '88px' })
  } finally {
    await m.unmount()
    vi.unstubAllGlobals()
    restore()
    host.remove()
  }
  assert.equal(disconnected, true)
})
