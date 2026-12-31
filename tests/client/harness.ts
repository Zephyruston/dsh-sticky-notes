import { act, Fragment } from 'react'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { ClientCtx, LocaleService } from '../../src/client/index'
import type { StickyApi } from '../../src/client/api'
import { DICTS } from '../../src/client/i18n'
import type { LocaleSnapshotLike, SnapshotSelector, Translator } from '../../src/client/sticky-hud'
import type { HostDeck, Note } from '../../src/shared/notes'

export class TestLocale implements LocaleService {
  readonly dicts = new Map<string, Record<string, Record<string, string>>>()
  active = 'en'

  register(ns: string, dicts: Record<string, Record<string, string>>): () => void {
    this.dicts.set(ns, dicts)
    return () => {
      this.dicts.delete(ns)
    }
  }

  bind(ns: string): Translator {
    return (key, params) => {
      const text = this.dicts.get(ns)?.[this.active]?.[key] ?? key
      if (params === undefined) return text
      return text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match))
    }
  }

  getSnapshot(): LocaleSnapshotLike {
    return { active: this.active }
  }

  subscribe(_listener: () => void): () => void {
    return () => {}
  }
}

export interface SlotEntry {
  spec: Record<string, unknown>
  component: (props: never) => unknown
}

export class TestSlots {
  readonly injected = new Map<string, Array<() => unknown>>()
  readonly registered: SlotEntry[] = []

  inject(name: string, callback: () => unknown): () => void {
    const list = this.injected.get(name) ?? []
    list.push(callback)
    this.injected.set(name, list)
    callback()
    return () => {}
  }

  register(spec: Record<string, unknown>, component: (props: never) => unknown): () => void {
    this.registered.push({ spec, component })
    return () => {}
  }
}

export class TestClientCtx {
  readonly slots = new TestSlots()
  readonly locale = new TestLocale()
  readonly effects: Array<() => unknown> = []

  effect(execute: () => unknown, _label?: string): () => void {
    this.effects.push(execute)
    execute()
    return () => {}
  }

  toCtx(): ClientCtx {
    return {
      slots: this.slots,
      locale: this.locale,
      effect: (execute: () => unknown, label?: string) => this.effect(execute, label),
    } as unknown as ClientCtx
  }
}

export function testTranslator(): Translator {
  const en = DICTS.en ?? {}
  return (key, params) => {
    const text = en[key] ?? key
    if (params === undefined) return text
    return text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match))
  }
}

export function InlinePortal({ children }: { readonly children?: ReactNode }): ReactNode {
  return createElement(Fragment, null, children)
}

export function selectorOf<T>(snapshot: T): SnapshotSelector<T> {
  return select => select(snapshot)
}

export class TestApi implements StickyApi {
  deck: HostDeck = { stored: false, notes: [] }
  readonly loads: string[] = []
  readonly saves: Note[][] = []
  resets = 0
  failLoad = false
  failSave = false
  failReset = false

  load(locale: string): Promise<HostDeck> {
    this.loads.push(locale)
    if (this.failLoad) return Promise.reject(new Error('load failed'))
    return Promise.resolve(this.deck)
  }

  save(notes: Note[]): Promise<void> {
    if (this.failSave) return Promise.reject(new Error('save failed'))
    this.saves.push(notes)
    this.deck = { stored: true, notes }
    return Promise.resolve()
  }

  reset(): Promise<void> {
    this.resets += 1
    if (this.failReset) return Promise.reject(new Error('reset failed'))
    this.deck = { stored: false, notes: [] }
    return Promise.resolve()
  }
}

export interface Mounted {
  container: HTMLElement
  rerender: (element: ReactElement) => Promise<void>
  unmount: () => Promise<void>
}

export async function mount(element: ReactElement, host?: HTMLElement): Promise<Mounted> {
  const container = host ?? document.createElement('div')
  if (host === undefined) document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return {
    container,
    rerender: async (next) => {
      await act(async () => {
        root.render(next)
      })
    },
    unmount: async () => {
      await act(async () => {
        root.unmount()
      })
      if (host === undefined) container.remove()
    },
  }
}

export function query(container: HTMLElement, selector: string): Element | null {
  return container.querySelector(selector)
}

export async function settle(): Promise<void> {
  await act(async () => {})
}

export async function click(element: Element | null, detail = 0): Promise<void> {
  if (element === null) throw new Error('click target is missing')
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }))
  })
}

export interface PointerOptions {
  pointerId?: number
  pointerType?: string
  button?: number
  clientX?: number
  clientY?: number
}

export async function pointer(
  target: EventTarget | null,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  options: PointerOptions = {},
): Promise<MouseEvent> {
  if (target === null) throw new Error('pointer target is missing')
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: options.button ?? 0,
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
  })
  Object.defineProperty(event, 'pointerId', { value: options.pointerId ?? 1 })
  Object.defineProperty(event, 'pointerType', { value: options.pointerType ?? 'mouse' })
  await act(async () => {
    target.dispatchEvent(event)
  })
  return event
}

export function rect(partial: Partial<DOMRect> = {}): DOMRect {
  const left = partial.left ?? 0
  const top = partial.top ?? 0
  const right = partial.right ?? left + (partial.width ?? 0)
  const bottom = partial.bottom ?? top + (partial.height ?? 0)
  const width = partial.width ?? right - left
  const height = partial.height ?? bottom - top
  return {
    x: left,
    y: top,
    left,
    top,
    right,
    bottom,
    width,
    height,
    toJSON: () => ({}),
  }
}

export interface RectStubs {
  root?: Partial<DOMRect>
  anchor?: Partial<DOMRect>
  seat?: Partial<DOMRect>
}

export function stubRects(stubs: RectStubs): () => void {
  const original = HTMLElement.prototype.getBoundingClientRect
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
    if (this.classList.contains('dsh-sticky-notes-root')) return rect(stubs.root)
    if (this.classList.contains('dsh-sticky-notes-anchor')) return rect(stubs.anchor)
    if (this.hasAttribute('data-composer-seat')) return rect(stubs.seat)
    return rect()
  }
  return () => {
    HTMLElement.prototype.getBoundingClientRect = original
  }
}

export async function setValue(element: Element | null, value: string): Promise<void> {
  if (element === null) throw new Error('value target is missing')
  const setter = element instanceof HTMLTextAreaElement
    ? Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    : Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (setter === undefined) throw new Error('value setter is missing')
  await act(async () => {
    setter.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export async function chooseFile(input: Element | null, file: File | null): Promise<void> {
  if (input === null) throw new Error('file input is missing')
  Object.defineProperty(input, 'files', { value: file === null ? null : [file], configurable: true })
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

export function assert(condition: unknown, message = 'assertion failed'): asserts condition {
  if (!condition) throw new Error(message)
}

export { createElement }
