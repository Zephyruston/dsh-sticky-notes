import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { clearPosition, loadPosition, savePosition } from './storage'
import {
  HUD_VIEWPORT_MARGIN,
  observeTargets,
  resolveHudPosition,
  syncHudGeometry,
  type HudPosition,
} from './position'

const DRAG_THRESHOLD = 3

type DragMode = 'header' | 'pill'

interface DragState {
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
  moved: boolean
  mode: DragMode
}

export interface HudDrag {
  anchorRef: RefObject<HTMLSpanElement | null>
  rootRef: RefObject<HTMLDivElement | null>
  position: HudPosition | null
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  shouldActivatePill: () => boolean
  resetPosition: () => void
}

export function useHudDrag(): HudDrag {
  const [storedPosition] = useState(loadPosition)
  const [position, setPosition] = useState<HudPosition | null>(storedPosition)
  const baseRef = useRef<HudPosition | null>(storedPosition)
  const positionRef = useRef<HudPosition>(storedPosition ?? { x: HUD_VIEWPORT_MARGIN, y: HUD_VIEWPORT_MARGIN })
  const measuredRef = useRef(storedPosition !== null)
  const anchorRef = useRef<HTMLSpanElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)
  const dragRef = useRef<DragState | null>(null)

  const measure = useCallback((): void => {
    if (draggingRef.current) return
    const geometry = syncHudGeometry(rootRef.current, anchorRef.current)
    const next = resolveHudPosition(
      baseRef.current,
      geometry.size,
      geometry.viewport,
      geometry.anchor,
      geometry.obstacle,
    )
    const current = positionRef.current
    positionRef.current = next
    if (!measuredRef.current || current.x !== next.x || current.y !== next.y) {
      measuredRef.current = true
      setPosition(next)
    }
  }, [])

  useLayoutEffect(() => {
    measure()
  })

  useEffect(() => {
    const onResize = (): void => {
      measure()
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
    }
  }, [measure])

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      measure()
    })
    for (const element of observeTargets(rootRef.current, anchorRef.current)) observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [measure])

  const resetPosition = useCallback((): void => {
    clearPosition()
    baseRef.current = null
    measuredRef.current = false
    measure()
  }, [measure])

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const target = event.target as Element
    const header = target.closest('.dsh-sticky-notes-head')
    const pill = target.closest('.dsh-sticky-notes-pill')
    const interactive = target.closest('button, a, input, textarea, select, [contenteditable="true"], [role="button"]')
    let mode: DragMode | null = null
    if (header !== null && interactive === null) mode = 'header'
    else if (pill !== null) mode = 'pill'
    if (mode === null) return
    if (mode === 'header') event.preventDefault()
    draggingRef.current = true
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: positionRef.current.x,
      originY: positionRef.current.y,
      moved: false,
      mode,
    }
  }, [])

  useEffect(() => {
    const onMove = (event: PointerEvent): void => {
      const drag = dragRef.current
      if (drag === null || drag.pointerId !== event.pointerId) return
      const dx = event.clientX - drag.startX
      const dy = event.clientY - drag.startY
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return
        drag.moved = true
      }
      const geometry = syncHudGeometry(rootRef.current, anchorRef.current)
      const next = resolveHudPosition(
        { x: drag.originX + dx, y: drag.originY + dy },
        geometry.size,
        geometry.viewport,
        geometry.anchor,
        geometry.obstacle,
      )
      baseRef.current = next
      positionRef.current = next
      setPosition(next)
    }
    const onUp = (event: PointerEvent): void => {
      const drag = dragRef.current
      if (drag === null || drag.pointerId !== event.pointerId) return
      dragRef.current = null
      draggingRef.current = false
      if (drag.moved) savePosition(positionRef.current)
      measure()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      dragRef.current = null
      draggingRef.current = false
    }
  }, [measure])

  const shouldActivatePill = useCallback((): boolean => {
    const drag = dragRef.current
    return drag !== null && drag.mode === 'pill' && !drag.moved
  }, [])

  return { anchorRef, rootRef, position, onPointerDown, shouldActivatePill, resetPosition }
}
