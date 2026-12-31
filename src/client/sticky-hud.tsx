import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  CATEGORIES,
  createNoteId,
  defaultNotes,
  parseDeckFile,
  type DeckParseError,
  type HostDeck,
  type Note,
  type NoteCategory,
} from '../shared/notes'
import type { StickyApi } from './api'
import { copyText, downloadDeck } from './files'
import { clearDeck, loadDeck, loadState, markMigrated, needsMigration, saveDeck, saveState } from './storage'
import { ensureStyles } from './styles'
import { useHudDrag } from './use-hud-drag'

export type Translator = (key: string, params?: Record<string, string | number>) => string

export interface LocaleSnapshotLike {
  readonly active: string
}

export type SnapshotSelector<T> = <S>(select: (snapshot: T) => S) => S

export type DocumentPortal = (props: { readonly children?: ReactNode }) => ReactNode

export interface StickyHudProps {
  t: Translator
  useLocale: SnapshotSelector<LocaleSnapshotLike>
  useDocumentPortal: () => DocumentPortal
  api: StickyApi
}

interface CopyState {
  id: string
  ok: boolean
}

interface Notice {
  kind: 'ok' | 'error'
  text: string
}

interface Draft {
  id: string | null
  category: NoteCategory
  title: string
  body: string
  code: string
}

const CATEGORY_KEYS: Record<NoteCategory, string> = {
  git: 'category.git',
  github: 'category.github',
  other: 'category.other',
}

const PARSE_ERROR_KEYS: Record<DeckParseError, string> = {
  'invalid-json': 'import.invalidJson',
  'invalid-format': 'import.invalidFormat',
  'invalid-note': 'import.invalidNote',
}

const COPY_FEEDBACK_MS = 1600
const HOST_POLL_MS = 3000

function emptyDraft(category: NoteCategory): Draft {
  return { id: null, category, title: '', body: '', code: '' }
}

function draftOf(note: Note): Draft {
  return { id: note.id, category: note.category, title: note.title, body: note.body, code: note.code ?? '' }
}

function NoteIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 2.5h10a1 1 0 0 1 1 1v6.2L9.7 13.5H3a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z" />
      <path d="M9.5 13.2V10a.5.5 0 0 1 .5-.5h2.2" />
    </svg>
  )
}

function NoticeLine({ notice }: { readonly notice: Notice }) {
  const isError = notice.kind === 'error'
  return (
    <p
      className={isError ? 'dsh-sticky-notes-notice dsh-sticky-notes-notice-error' : 'dsh-sticky-notes-notice'}
      role={isError ? 'alert' : 'status'}
    >
      {notice.text}
    </p>
  )
}

function HudHeader({ label, children }: { readonly label: ReactNode; readonly children: ReactNode }) {
  return (
    <header className="dsh-sticky-notes-head">
      <span className="dsh-sticky-notes-label">
        <NoteIcon />
        {label}
      </span>
      <span className="dsh-sticky-notes-actions">{children}</span>
    </header>
  )
}

function CardActions({ t, onOpenList, onCollapse, onResetPosition }: {
  readonly t: Translator
  readonly onOpenList: () => void
  readonly onCollapse: () => void
  readonly onResetPosition: () => void
}) {
  return (
    <>
      <button type="button" className="dsh-sticky-notes-ghost" onClick={onResetPosition}>{t('hud.resetPosition')}</button>
      <button type="button" className="dsh-sticky-notes-ghost" onClick={onOpenList}>{t('hud.all')}</button>
      <button type="button" className="dsh-sticky-notes-ghost" onClick={onCollapse}>{t('hud.collapse')}</button>
    </>
  )
}

interface NoteCardProps {
  t: Translator
  note: Note
  index: number
  total: number
  copyState: CopyState | null
  onCopy: (id: string, code: string) => Promise<void>
  onPrev: () => void
  onNext: () => void
  onOpenList: () => void
  onCollapse: () => void
  onResetPosition: () => void
}

function NoteCard({
  t, note, index, total, copyState, onCopy, onPrev, onNext, onOpenList, onCollapse, onResetPosition,
}: NoteCardProps) {
  const code = note.code
  const copyLabel = copyState !== null && copyState.id === note.id
    ? (copyState.ok ? t('hud.copied') : t('hud.copyFailed'))
    : t('hud.copy')
  return (
    <section className="dsh-sticky-notes-card" aria-label={t('hud.title')}>
      <HudHeader label={t('hud.title')}>
        <CardActions t={t} onOpenList={onOpenList} onCollapse={onCollapse} onResetPosition={onResetPosition} />
      </HudHeader>
      <div className="dsh-sticky-notes-body">
        <span className="dsh-sticky-notes-tag">{t(CATEGORY_KEYS[note.category])}</span>
        <h3 className="dsh-sticky-notes-note-title">{note.title}</h3>
        {note.body === '' ? null : <p className="dsh-sticky-notes-note-body">{note.body}</p>}
        {code === undefined ? null : (
          <div className="dsh-sticky-notes-code">
            <pre>{code}</pre>
            <button
              type="button"
              className="dsh-sticky-notes-copy"
              onClick={() => { void onCopy(note.id, code) }}
            >
              {copyLabel}
            </button>
          </div>
        )}
      </div>
      <footer className="dsh-sticky-notes-foot">
        <button type="button" disabled={total <= 1} onClick={onPrev}>‹ {t('hud.prev')}</button>
        <span className="dsh-sticky-notes-counter">{t('hud.counter', { index: index + 1, total })}</span>
        <button type="button" disabled={total <= 1} onClick={onNext}>{t('hud.next')} ›</button>
      </footer>
    </section>
  )
}

interface NoteEditorProps {
  t: Translator
  initial: Draft
  onSave: (note: Note) => void
  onCancel: () => void
}

function NoteEditor({ t, initial, onSave, onCancel }: NoteEditorProps) {
  const [category, setCategory] = useState<NoteCategory>(initial.category)
  const [title, setTitle] = useState(initial.title)
  const [body, setBody] = useState(initial.body)
  const [code, setCode] = useState(initial.code)
  const [invalid, setInvalid] = useState(false)

  const submit = (): void => {
    const trimmedTitle = title.trim()
    if (trimmedTitle === '') {
      setInvalid(true)
      return
    }
    const trimmedBody = body.trim()
    const trimmedCode = code.trim()
    const base: Note = { id: initial.id ?? createNoteId(), category, title: trimmedTitle, body: trimmedBody }
    onSave(trimmedCode === '' ? base : { ...base, code: trimmedCode })
  }

  return (
    <form
      className="dsh-sticky-notes-editor"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <div className="dsh-sticky-notes-category">
        <span className="dsh-sticky-notes-field-label">{t('category.label')}</span>
        <div className="dsh-sticky-notes-segment" role="group" aria-label={t('category.label')}>
          {CATEGORIES.map(item => (
            <button
              key={item}
              type="button"
              className="dsh-sticky-notes-chip"
              aria-pressed={category === item}
              onClick={() => { setCategory(item) }}
            >
              {t(CATEGORY_KEYS[item])}
            </button>
          ))}
        </div>
      </div>
      <label>
        {t('editor.title')}
        <input
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            setInvalid(false)
          }}
          placeholder={t('editor.titlePlaceholder')}
        />
      </label>
      {invalid ? <p className="dsh-sticky-notes-notice dsh-sticky-notes-notice-error" role="alert">{t('editor.required')}</p> : null}
      <label>
        {t('editor.body')}
        <textarea
          rows={4}
          value={body}
          onChange={(event) => { setBody(event.target.value) }}
          placeholder={t('editor.bodyPlaceholder')}
        />
      </label>
      <label>
        {t('editor.code')}
        <textarea
          rows={3}
          value={code}
          onChange={(event) => { setCode(event.target.value) }}
          placeholder={t('editor.codePlaceholder')}
        />
      </label>
      <div className="dsh-sticky-notes-editor-actions">
        <button type="submit" className="dsh-sticky-notes-primary">{t('hud.save')}</button>
        <button type="button" className="dsh-sticky-notes-ghost" onClick={onCancel}>{t('hud.cancel')}</button>
      </div>
    </form>
  )
}

interface NotesManagerProps {
  t: Translator
  notes: readonly Note[]
  canRestore: boolean
  startEditing: boolean
  onBack: () => void
  onSelect: (index: number) => void
  onChange: (notes: Note[]) => void
  onRestore: () => void
  onResetPosition: () => void
}

function NotesManager({
  t, notes, canRestore, startEditing, onBack, onSelect, onChange, onRestore, onResetPosition,
}: NotesManagerProps) {
  const [editing, setEditing] = useState<Draft | null>(() => (startEditing ? emptyDraft('git') : null))
  const [filter, setFilter] = useState<'all' | NoteCategory>('all')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [confirmRestore, setConfirmRestore] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  const clearConfirmations = (): void => {
    setConfirmDeleteId(null)
    setConfirmRestore(false)
  }

  const startAdd = (): void => {
    setEditing(emptyDraft(filter === 'all' ? 'git' : filter))
    clearConfirmations()
    setNotice(null)
  }

  const startEdit = (note: Note): void => {
    setEditing(draftOf(note))
    clearConfirmations()
    setNotice(null)
  }

  const saveNote = (note: Note): void => {
    const exists = notes.some(item => item.id === note.id)
    onChange(exists ? notes.map(item => (item.id === note.id ? note : item)) : [...notes, note])
    setEditing(null)
    clearConfirmations()
  }

  const deleteNote = (id: string): void => {
    onChange(notes.filter(item => item.id !== id))
    setConfirmDeleteId(null)
  }

  const restore = (): void => {
    if (!confirmRestore) {
      setConfirmRestore(true)
      setConfirmDeleteId(null)
      return
    }
    onRestore()
    setConfirmRestore(false)
    setNotice({ kind: 'ok', text: t('hud.restored') })
  }

  const exportNotes = (): void => {
    downloadDeck(notes)
    setNotice({ kind: 'ok', text: t('export.done') })
  }

  const importFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (file === undefined) return
    try {
      const text = await file.text()
      const parsed = parseDeckFile(text)
      if (!parsed.ok) {
        setNotice({ kind: 'error', text: t(PARSE_ERROR_KEYS[parsed.error]) })
        return
      }
      onChange(parsed.notes)
      setEditing(null)
      clearConfirmations()
      setNotice({ kind: 'ok', text: t('import.done', { count: parsed.notes.length }) })
    } catch {
      setNotice({ kind: 'error', text: t('import.failed') })
    }
  }

  if (editing !== null) {
    return (
      <section className="dsh-sticky-notes-card dsh-sticky-notes-manager" aria-label={t('hud.listTitle')}>
        <HudHeader label={editing.id === null ? t('editor.new') : t('editor.edit')}>
          <button type="button" className="dsh-sticky-notes-ghost" onClick={onBack}>{t('hud.back')}</button>
          <button type="button" className="dsh-sticky-notes-ghost" onClick={onResetPosition}>{t('hud.resetPosition')}</button>
        </HudHeader>
        <NoteEditor t={t} initial={editing} onSave={saveNote} onCancel={() => { setEditing(null) }} />
      </section>
    )
  }

  const rows = notes
    .map((note, index) => ({ note, index }))
    .filter(row => filter === 'all' || row.note.category === filter)

  return (
    <section className="dsh-sticky-notes-card dsh-sticky-notes-manager" aria-label={t('hud.listTitle')}>
      <HudHeader
        label={(
          <>
            {t('hud.listTitle')}
            <span className="dsh-sticky-notes-count">{t('hud.listCount', { count: notes.length })}</span>
          </>
        )}
      >
        <button type="button" className="dsh-sticky-notes-ghost" onClick={onBack}>{t('hud.back')}</button>
        <button type="button" className="dsh-sticky-notes-ghost" onClick={onResetPosition}>{t('hud.resetPosition')}</button>
      </HudHeader>
      <div className="dsh-sticky-notes-toolbar">
        <button type="button" className="dsh-sticky-notes-primary" onClick={startAdd}>{t('hud.add')}</button>
        <button type="button" className="dsh-sticky-notes-ghost" disabled={notes.length === 0} onClick={exportNotes}>
          {t('hud.export')}
        </button>
        <label className="dsh-sticky-notes-import">
          {t('hud.import')}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(event) => { void importFile(event) }}
          />
        </label>
        <button type="button" className="dsh-sticky-notes-ghost" disabled={!canRestore} onClick={restore}>
          {confirmRestore ? t('hud.restoreConfirm') : t('hud.restore')}
        </button>
        {confirmRestore ? (
          <button type="button" className="dsh-sticky-notes-ghost" onClick={() => { setConfirmRestore(false) }}>
            {t('hud.cancel')}
          </button>
        ) : null}
      </div>
      <div className="dsh-sticky-notes-filters" role="group" aria-label={t('category.label')}>
        <button
          type="button"
          className="dsh-sticky-notes-chip"
          aria-pressed={filter === 'all'}
          onClick={() => { setFilter('all') }}
        >
          {t('category.all')}
          <span className="dsh-sticky-notes-chip-count">{notes.length}</span>
        </button>
        {CATEGORIES.map(item => (
          <button
            key={item}
            type="button"
            className="dsh-sticky-notes-chip"
            aria-pressed={filter === item}
            onClick={() => { setFilter(item) }}
          >
            {t(CATEGORY_KEYS[item])}
            <span className="dsh-sticky-notes-chip-count">
              {notes.filter(note => note.category === item).length}
            </span>
          </button>
        ))}
      </div>
      {notice === null ? null : <NoticeLine notice={notice} />}
      {rows.length === 0 ? (
        <p className="dsh-sticky-notes-empty-text">{t('hud.empty')}</p>
      ) : (
        <div className="dsh-sticky-notes-list">
          {CATEGORIES.map((category) => {
            const group = rows.filter(row => row.note.category === category)
            if (group.length === 0) return null
            return (
              <div key={category} className="dsh-sticky-notes-group">
                <div className="dsh-sticky-notes-group-head">
                  <span>{t(CATEGORY_KEYS[category])}</span>
                  <span>{t('hud.listCount', { count: group.length })}</span>
                </div>
                <ul className="dsh-sticky-notes-group-list">
                  {group.map(({ note, index: rowIndex }) => (
                    <li key={note.id} className="dsh-sticky-notes-row">
                      <button type="button" className="dsh-sticky-notes-row-main" onClick={() => { onSelect(rowIndex) }}>
                        <span className="dsh-sticky-notes-row-title">{note.title}</span>
                        {note.body === '' ? null : <span className="dsh-sticky-notes-row-body">{note.body}</span>}
                      </button>
                      <span className="dsh-sticky-notes-row-actions">
                        {confirmDeleteId === note.id ? (
                          <>
                            <button type="button" className="dsh-sticky-notes-danger" onClick={() => { deleteNote(note.id) }}>
                              {t('hud.deleteConfirm')}
                            </button>
                            <button type="button" className="dsh-sticky-notes-ghost" onClick={() => { setConfirmDeleteId(null) }}>
                              {t('hud.cancel')}
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="dsh-sticky-notes-ghost" onClick={() => { startEdit(note) }}>
                              {t('hud.edit')}
                            </button>
                            <button
                              type="button"
                              className="dsh-sticky-notes-ghost"
                              onClick={() => {
                                setConfirmDeleteId(note.id)
                                setConfirmRestore(false)
                              }}
                            >
                              {t('hud.delete')}
                            </button>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function StickyHud({ t, useLocale, useDocumentPortal, api }: StickyHudProps) {
  const activeLocale = useLocale(locale => locale.active)
  const Portal = useDocumentPortal()
  const [storedDeck, setStoredDeck] = useState<Note[] | null>(loadDeck)
  const [initial] = useState(loadState)
  const [index, setIndex] = useState(initial.index)
  const [collapsed, setCollapsed] = useState(initial.collapsed)
  const [view, setView] = useState<'card' | 'list'>('card')
  const [startAdding, setStartAdding] = useState(false)
  const [copyState, setCopyState] = useState<CopyState | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const deckRef = useRef<Note[] | null>(storedDeck)
  const serverKeyRef = useRef<string | null>(null)
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())

  useLayoutEffect(() => {
    ensureStyles()
  }, [])
  const { anchorRef, rootRef, position, onPointerDown, shouldActivatePill, resetPosition } = useHudDrag()

  const notes = useMemo(() => storedDeck ?? defaultNotes(activeLocale), [storedDeck, activeLocale])
  const total = notes.length
  const currentIndex = Math.min(index, Math.max(0, total - 1))
  const current = total === 0 ? undefined : notes[currentIndex]

  useEffect(() => {
    saveState({ index: currentIndex, collapsed })
  }, [currentIndex, collapsed])

  useEffect(() => () => {
    if (copyTimer.current !== null) clearTimeout(copyTimer.current)
  }, [])

  const applyDeck = useCallback((next: Note[] | null): void => {
    deckRef.current = next
    setStoredDeck(next)
    if (next === null) clearDeck()
    else saveDeck(next)
  }, [])

  const syncFromHost = useCallback(async (locale: string): Promise<void> => {
    let result: HostDeck
    try {
      result = await api.load(locale)
    } catch {
      return
    }
    const key = result.stored ? JSON.stringify(result.notes) : ''
    if (serverKeyRef.current === key) return
    if (!result.stored) {
      if (serverKeyRef.current === null && deckRef.current !== null && needsMigration()) {
        const local = deckRef.current
        serverKeyRef.current = JSON.stringify(local)
        try {
          await api.save(local)
          markMigrated()
        } catch {
          serverKeyRef.current = null
        }
        return
      }
      markMigrated()
      serverKeyRef.current = ''
      if (deckRef.current !== null) applyDeck(null)
      return
    }
    markMigrated()
    const previous = deckRef.current ?? defaultNotes(locale)
    const previousIds = new Set(previous.map(note => note.id))
    const freshIndex = result.notes.findIndex(note => !previousIds.has(note.id))
    serverKeyRef.current = key
    applyDeck(result.notes)
    if (freshIndex >= 0) setIndex(freshIndex)
  }, [api, applyDeck])

  useEffect(() => {
    const run = (): void => {
      void syncFromHost(activeLocale)
    }
    run()
    const timer = setInterval(run, HOST_POLL_MS)
    window.addEventListener('focus', run)
    document.addEventListener('visibilitychange', run)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', run)
      document.removeEventListener('visibilitychange', run)
    }
  }, [activeLocale, syncFromHost])

  const replaceDeck = (next: Note[]): void => {
    const previousKey = serverKeyRef.current
    const key = JSON.stringify(next)
    serverKeyRef.current = key
    applyDeck(next)
    const run = saveQueueRef.current.then(() => api.save(next))
    saveQueueRef.current = run.catch(() => {})
    void run.catch(() => {
      if (serverKeyRef.current === key) serverKeyRef.current = previousKey
    })
  }

  const restoreDefaults = (): void => {
    const previousKey = serverKeyRef.current
    serverKeyRef.current = ''
    applyDeck(null)
    setIndex(0)
    const run = saveQueueRef.current.then(() => api.reset())
    saveQueueRef.current = run.catch(() => {})
    void run.catch(() => {
      if (serverKeyRef.current === '') serverKeyRef.current = previousKey
    })
  }

  const copyCode = async (id: string, code: string): Promise<void> => {
    const ok = await copyText(code)
    if (copyTimer.current !== null) clearTimeout(copyTimer.current)
    setCopyState({ id, ok })
    copyTimer.current = setTimeout(() => {
      copyTimer.current = null
      setCopyState(null)
    }, COPY_FEEDBACK_MS)
  }

  const openManager = (adding: boolean): void => {
    setStartAdding(adding)
    setView('list')
  }

  const collapse = (): void => {
    setView('card')
    setCollapsed(true)
  }

  const selectNote = (nextIndex: number): void => {
    setIndex(nextIndex)
    setView('card')
  }

  const step = (delta: number): void => {
    setIndex((currentIndex + delta + total) % total)
  }

  const rootStyle: CSSProperties = position === null
    ? { visibility: 'hidden' }
    : { left: position.x, top: position.y }

  let content: ReactNode
  if (collapsed) {
    content = (
      <button
        type="button"
        className="dsh-sticky-notes-pill"
        onPointerUp={(event) => {
          if (event.button !== 0) return
          if (!shouldActivatePill()) return
          setCollapsed(false)
        }}
        onClick={(event) => {
          if (event.detail === 0) setCollapsed(false)
        }}
        aria-label={t('hud.open')}
      >
        <NoteIcon />
        <span>{t('hud.title')}</span>
        {total === 0 ? null : <span className="dsh-sticky-notes-pill-count">{`${currentIndex + 1}/${total}`}</span>}
      </button>
    )
  } else if (view === 'list') {
    content = (
      <NotesManager
        t={t}
        notes={notes}
        canRestore={storedDeck !== null}
        startEditing={startAdding}
        onBack={() => { setView('card') }}
        onSelect={selectNote}
        onChange={replaceDeck}
        onRestore={restoreDefaults}
        onResetPosition={resetPosition}
      />
    )
  } else if (current === undefined) {
    content = (
      <section className="dsh-sticky-notes-card" aria-label={t('hud.title')}>
        <HudHeader label={t('hud.title')}>
          <CardActions
            t={t}
            onOpenList={() => { openManager(false) }}
            onCollapse={collapse}
            onResetPosition={resetPosition}
          />
        </HudHeader>
        <div className="dsh-sticky-notes-empty">
          <p>{t('hud.empty')}</p>
          <button type="button" className="dsh-sticky-notes-primary" onClick={() => { openManager(true) }}>
            {t('hud.add')}
          </button>
        </div>
      </section>
    )
  } else {
    content = (
      <NoteCard
        t={t}
        note={current}
        index={currentIndex}
        total={total}
        copyState={copyState}
        onCopy={copyCode}
        onPrev={() => { step(-1) }}
        onNext={() => { step(1) }}
        onOpenList={() => { openManager(false) }}
        onCollapse={collapse}
        onResetPosition={resetPosition}
      />
    )
  }

  return (
    <>
      <span ref={anchorRef} className="dsh-sticky-notes-anchor" aria-hidden="true" />
      <Portal>
        <div
          ref={rootRef}
          className="dsh-sticky-notes-root"
          style={rootStyle}
          onPointerDown={onPointerDown}
        >
          {content}
        </div>
      </Portal>
    </>
  )
}
