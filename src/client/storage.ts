import {
  DECK_STORAGE_KEY,
  POSITION_STORAGE_KEY,
  STATE_STORAGE_KEY,
  parseDeckFile,
  serializeDeck,
  type Note,
} from '../shared/notes'
import type { HudPosition } from './position'

export const HOST_SYNC_KEY = 'dsh-sticky-notes:host-sync:v1'

export interface HudState {
  index: number
  collapsed: boolean
}

function initialState(): HudState {
  return { index: 0, collapsed: false }
}

export function needsMigration(): boolean {
  try {
    return globalThis.localStorage.getItem(HOST_SYNC_KEY) === null
  } catch {
    return false
  }
}

export function markMigrated(): void {
  try {
    globalThis.localStorage.setItem(HOST_SYNC_KEY, '1')
  } catch {
    return
  }
}

export function loadDeck(): Note[] | null {
  try {
    const raw = globalThis.localStorage.getItem(DECK_STORAGE_KEY)
    if (raw === null) return null
    const parsed = parseDeckFile(raw)
    return parsed.ok ? parsed.notes : null
  } catch {
    return null
  }
}

export function saveDeck(notes: readonly Note[]): void {
  try {
    globalThis.localStorage.setItem(DECK_STORAGE_KEY, serializeDeck(notes))
  } catch {
    return
  }
}

export function clearDeck(): void {
  try {
    globalThis.localStorage.removeItem(DECK_STORAGE_KEY)
  } catch {
    return
  }
}

export function loadState(): HudState {
  try {
    const raw = globalThis.localStorage.getItem(STATE_STORAGE_KEY)
    if (raw === null) return initialState()
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return initialState()
    const record = data as { index?: unknown; collapsed?: unknown }
    const index = typeof record.index === 'number' && record.index >= 0 ? Math.floor(record.index) : 0
    return { index, collapsed: record.collapsed === true }
  } catch {
    return initialState()
  }
}

export function saveState(state: HudState): void {
  try {
    globalThis.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state))
  } catch {
    return
  }
}

export function loadPosition(): HudPosition | null {
  try {
    const raw = globalThis.localStorage.getItem(POSITION_STORAGE_KEY)
    if (raw === null) return null
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    const record = data as { x?: unknown; y?: unknown }
    if (typeof record.x !== 'number' || typeof record.y !== 'number') return null
    if (!Number.isFinite(record.x) || !Number.isFinite(record.y)) return null
    return { x: record.x, y: record.y }
  } catch {
    return null
  }
}

export function savePosition(position: HudPosition): void {
  try {
    globalThis.localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(position))
  } catch {
    return
  }
}

export function clearPosition(): void {
  try {
    globalThis.localStorage.removeItem(POSITION_STORAGE_KEY)
  } catch {
    return
  }
}
