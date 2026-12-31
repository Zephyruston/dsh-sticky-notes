export interface HudPosition {
  x: number
  y: number
}

export interface HudSize {
  width: number
  height: number
}

export interface HudRect {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

export interface HudGeometry {
  size: HudSize
  viewport: HudSize
  anchor: HudRect | null
  obstacle: HudRect | null
}

export const HUD_VIEWPORT_MARGIN = 8
export const HUD_ANCHOR_INSET = 16
export const HUD_ANCHOR_GAP = 12
export const HUD_MIN_HEIGHT = 180
export const HUD_MAX_HEIGHT_VAR = '--dsh-sticky-notes-max-height'

export function clampPosition(position: HudPosition, size: HudSize, viewport: HudSize): HudPosition {
  const maxX = Math.max(HUD_VIEWPORT_MARGIN, viewport.width - size.width - HUD_VIEWPORT_MARGIN)
  const maxY = Math.max(HUD_VIEWPORT_MARGIN, viewport.height - size.height - HUD_VIEWPORT_MARGIN)
  return {
    x: Math.min(Math.max(position.x, HUD_VIEWPORT_MARGIN), maxX),
    y: Math.min(Math.max(position.y, HUD_VIEWPORT_MARGIN), maxY),
  }
}

export function defaultPosition(anchor: HudRect | null, size: HudSize, viewport: HudSize): HudPosition {
  if (anchor === null) {
    return clampPosition({ x: viewport.width - size.width - HUD_VIEWPORT_MARGIN, y: HUD_VIEWPORT_MARGIN }, size, viewport)
  }
  return clampPosition(
    { x: anchor.right - size.width - HUD_ANCHOR_INSET, y: anchor.top - size.height - HUD_ANCHOR_GAP },
    size,
    viewport,
  )
}

export function avoidObstacle(position: HudPosition, size: HudSize, obstacle: HudRect | null, viewport: HudSize): HudPosition {
  const clamped = clampPosition(position, size, viewport)
  if (obstacle === null) return clamped
  const overlaps = clamped.x < obstacle.right
    && clamped.x + size.width > obstacle.left
    && clamped.y < obstacle.bottom
    && clamped.y + size.height > obstacle.top
  if (!overlaps) return clamped
  return clampPosition({ x: clamped.x, y: obstacle.top - size.height - HUD_ANCHOR_GAP }, size, viewport)
}

export function resolveHudPosition(
  position: HudPosition | null,
  size: HudSize,
  viewport: HudSize,
  anchor: HudRect | null,
  obstacle: HudRect | null,
): HudPosition {
  return avoidObstacle(position ?? defaultPosition(anchor, size, viewport), size, obstacle, viewport)
}

function toRect(rect: DOMRect): HudRect {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  }
}

export function syncHudGeometry(root: HTMLElement | null, anchor: HTMLElement | null): HudGeometry {
  const anchorRect = anchor?.getBoundingClientRect() ?? null
  const seat = anchor?.closest<HTMLElement>('[data-composer-seat]') ?? null
  const seatRect = seat?.getBoundingClientRect() ?? null
  const obstacle = seatRect !== null && seatRect.width > 0 && seatRect.height > 0 ? toRect(seatRect) : null
  const inputRect = anchorRect !== null && anchorRect.width > 0 ? toRect(anchorRect) : null
  const capTop = obstacle === null ? null : Math.max(obstacle.top, inputRect?.top ?? obstacle.top)
  applyHeightCap(root, capTop)
  const rootRect = root?.getBoundingClientRect()
  return {
    size: { width: rootRect?.width ?? 0, height: rootRect?.height ?? 0 },
    viewport: { width: window.innerWidth, height: window.innerHeight },
    anchor: inputRect,
    obstacle,
  }
}

export function applyHeightCap(root: HTMLElement | null, capTop: number | null): void {
  if (root === null) return
  if (capTop === null) {
    root.style.removeProperty(HUD_MAX_HEIGHT_VAR)
    return
  }
  const available = Math.max(0, capTop - HUD_ANCHOR_GAP - HUD_VIEWPORT_MARGIN)
  root.style.setProperty(HUD_MAX_HEIGHT_VAR, `${Math.max(available, HUD_MIN_HEIGHT)}px`)
}

export function observeTargets(root: HTMLElement | null, anchor: HTMLElement | null): HTMLElement[] {
  const targets: HTMLElement[] = []
  if (root !== null) targets.push(root)
  if (anchor !== null) {
    targets.push(anchor)
    const seat = anchor.closest<HTMLElement>('[data-composer-seat]')
    if (seat !== null) targets.push(seat)
  }
  return targets
}
