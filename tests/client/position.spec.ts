import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  applyHeightCap,
  avoidObstacle,
  clampPosition,
  defaultPosition,
  HUD_MAX_HEIGHT_VAR,
  HUD_MIN_HEIGHT,
  observeTargets,
  resolveHudPosition,
  syncHudGeometry,
  type HudRect,
} from '../../src/client/position'
import { rect } from './harness'

const SIZE = { width: 360, height: 200 }
const VIEWPORT = { width: 1024, height: 768 }
const ANCHOR: HudRect = { left: 300, top: 600, right: 1000, bottom: 600, width: 700, height: 0 }
const OBSTACLE: HudRect = { left: 300, top: 600, right: 1000, bottom: 750, width: 700, height: 150 }

test('clampPosition keeps the HUD inside the viewport margins', () => {
  assert.deepEqual(clampPosition({ x: 100, y: 100 }, SIZE, VIEWPORT), { x: 100, y: 100 })
  assert.deepEqual(clampPosition({ x: -50, y: -50 }, SIZE, VIEWPORT), { x: 8, y: 8 })
  assert.deepEqual(clampPosition({ x: 5000, y: 5000 }, SIZE, VIEWPORT), { x: 656, y: 560 })
  assert.deepEqual(clampPosition({ x: 0, y: 0 }, { width: 2000, height: 2000 }, VIEWPORT), { x: 8, y: 8 })
})

test('defaultPosition anchors above the composer or falls back to the top-right corner', () => {
  assert.deepEqual(defaultPosition(null, SIZE, VIEWPORT), { x: 656, y: 8 })
  assert.deepEqual(defaultPosition(ANCHOR, SIZE, VIEWPORT), { x: 624, y: 388 })
  assert.deepEqual(defaultPosition({ ...ANCHOR, right: 200, top: 100 }, SIZE, VIEWPORT), { x: 8, y: 8 })
})

test('avoidObstacle shifts the HUD above the composer when they overlap', () => {
  assert.deepEqual(avoidObstacle({ x: 624, y: 388 }, SIZE, null, VIEWPORT), { x: 624, y: 388 })
  assert.deepEqual(avoidObstacle({ x: 624, y: 388 }, SIZE, OBSTACLE, VIEWPORT), { x: 624, y: 388 })
  assert.deepEqual(avoidObstacle({ x: 500, y: 500 }, SIZE, OBSTACLE, VIEWPORT), { x: 500, y: 388 })
})

test('avoidObstacle treats separated rectangles as non-overlapping', () => {
  assert.deepEqual(
    avoidObstacle({ x: 624, y: 388 }, SIZE, { left: 2000, top: 0, right: 3000, bottom: 1000, width: 1000, height: 1000 }, VIEWPORT),
    { x: 624, y: 388 },
  )
  assert.deepEqual(
    avoidObstacle({ x: 624, y: 388 }, SIZE, { left: 0, top: 0, right: 100, bottom: 1000, width: 100, height: 1000 }, VIEWPORT),
    { x: 624, y: 388 },
  )
  assert.deepEqual(
    avoidObstacle({ x: 624, y: 388 }, SIZE, { left: 0, top: 0, right: 1024, bottom: 0, width: 1024, height: 0 }, VIEWPORT),
    { x: 624, y: 388 },
  )
  assert.deepEqual(
    avoidObstacle({ x: 624, y: 388 }, SIZE, { left: 0, top: 1000, right: 1024, bottom: 1200, width: 1024, height: 200 }, VIEWPORT),
    { x: 624, y: 388 },
  )
})

test('resolveHudPosition uses the stored position when present and the default otherwise', () => {
  assert.deepEqual(resolveHudPosition(null, SIZE, VIEWPORT, ANCHOR, OBSTACLE), { x: 624, y: 388 })
  assert.deepEqual(resolveHudPosition({ x: 500, y: 500 }, SIZE, VIEWPORT, null, OBSTACLE), { x: 500, y: 388 })
})

test('applyHeightCap reserves the space above the composer input', () => {
  const root = document.createElement('div')
  applyHeightCap(root, OBSTACLE.top)
  assert.equal(root.style.getPropertyValue(HUD_MAX_HEIGHT_VAR), '580px')
  applyHeightCap(root, null)
  assert.equal(root.style.getPropertyValue(HUD_MAX_HEIGHT_VAR), '')
  applyHeightCap(root, 10)
  assert.equal(root.style.getPropertyValue(HUD_MAX_HEIGHT_VAR), `${HUD_MIN_HEIGHT}px`)
  applyHeightCap(null, OBSTACLE.top)
})

test('syncHudGeometry reads the root, anchor, and composer seat rects', () => {
  const seat = document.createElement('div')
  seat.setAttribute('data-composer-seat', '')
  const anchor = document.createElement('span')
  seat.appendChild(anchor)
  const root = document.createElement('div')
  document.body.append(root, seat)
  try {
    root.getBoundingClientRect = () => rect({ width: 360, height: 200 })
    anchor.getBoundingClientRect = () => rect({ left: 300, top: 600, width: 700, height: 0 })
    seat.getBoundingClientRect = () => rect({ left: 300, top: 600, width: 700, height: 150 })
    assert.deepEqual(syncHudGeometry(root, anchor), {
      size: { width: 360, height: 200 },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      anchor: ANCHOR,
      obstacle: OBSTACLE,
    })
    assert.deepEqual(syncHudGeometry(null, null), {
      size: { width: 0, height: 0 },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      anchor: null,
      obstacle: null,
    })
  } finally {
    root.remove()
    seat.remove()
  }
})

test('syncHudGeometry ignores zero-width anchors and zero-sized seats', () => {
  const root = document.createElement('div')
  const seat = document.createElement('div')
  seat.setAttribute('data-composer-seat', '')
  const anchor = document.createElement('span')
  seat.appendChild(anchor)
  document.body.append(root, seat)
  try {
    root.getBoundingClientRect = () => rect({ width: 360, height: 200 })
    anchor.getBoundingClientRect = () => rect({ left: 0, top: 0, width: 0, height: 0 })
    seat.getBoundingClientRect = () => rect({ left: 0, top: 0, width: 700, height: 150 })
    assert.equal(syncHudGeometry(root, anchor).anchor, null)
    anchor.getBoundingClientRect = () => rect({ left: 300, top: 600, width: 700, height: 0 })
    seat.getBoundingClientRect = () => rect({ left: 0, top: 0, width: 0, height: 150 })
    assert.equal(syncHudGeometry(root, anchor).obstacle, null)
    seat.getBoundingClientRect = () => rect({ left: 0, top: 0, width: 700, height: 0 })
    assert.equal(syncHudGeometry(root, anchor).obstacle, null)
  } finally {
    root.remove()
    seat.remove()
  }
})

test('syncHudGeometry leaves the obstacle empty when the anchor has no composer seat', () => {
  const root = document.createElement('div')
  const anchor = document.createElement('span')
  document.body.append(root, anchor)
  try {
    root.getBoundingClientRect = () => rect({ width: 360, height: 200 })
    anchor.getBoundingClientRect = () => rect({ left: 300, top: 600, width: 700, height: 0 })
    const geometry = syncHudGeometry(root, anchor)
    assert.equal(geometry.anchor?.width, 700)
    assert.equal(geometry.obstacle, null)
  } finally {
    root.remove()
    anchor.remove()
  }
})

test('syncHudGeometry caps the HUD to the input area instead of the whole composer seat', () => {
  const seat = document.createElement('div')
  seat.setAttribute('data-composer-seat', '')
  const anchor = document.createElement('span')
  seat.appendChild(anchor)
  const root = document.createElement('div')
  document.body.append(root, seat)
  try {
    root.getBoundingClientRect = () => rect({ width: 360, height: 200 })
    anchor.getBoundingClientRect = () => rect({ left: 300, top: 300, width: 700, height: 0 })
    seat.getBoundingClientRect = () => rect({ left: 300, top: 100, width: 700, height: 248 })
    const geometry = syncHudGeometry(root, anchor)
    assert.equal(root.style.getPropertyValue(HUD_MAX_HEIGHT_VAR), '280px')
    assert.equal(geometry.obstacle?.top, 100)
    assert.equal(geometry.anchor?.top, 300)
  } finally {
    root.remove()
    seat.remove()
  }
})

test('syncHudGeometry falls back to the composer seat when the anchor has no width', () => {
  const seat = document.createElement('div')
  seat.setAttribute('data-composer-seat', '')
  const anchor = document.createElement('span')
  seat.appendChild(anchor)
  const root = document.createElement('div')
  document.body.append(root, seat)
  try {
    root.getBoundingClientRect = () => rect({ width: 360, height: 200 })
    anchor.getBoundingClientRect = () => rect({ left: 0, top: 0, width: 0, height: 0 })
    seat.getBoundingClientRect = () => rect({ left: 300, top: 600, width: 700, height: 150 })
    const geometry = syncHudGeometry(root, anchor)
    assert.equal(root.style.getPropertyValue(HUD_MAX_HEIGHT_VAR), '580px')
    assert.equal(geometry.anchor, null)
    assert.equal(geometry.obstacle?.top, 600)
  } finally {
    root.remove()
    seat.remove()
  }
})

test('observeTargets collects the root, anchor, and composer seat', () => {
  const root = document.createElement('div')
  const seat = document.createElement('div')
  seat.setAttribute('data-composer-seat', '')
  const anchor = document.createElement('span')
  seat.appendChild(anchor)
  const lone = document.createElement('span')
  assert.deepEqual(observeTargets(null, null), [])
  assert.deepEqual(observeTargets(root, null), [root])
  assert.deepEqual(observeTargets(root, anchor), [root, anchor, seat])
  assert.deepEqual(observeTargets(root, lone), [root, lone])
})
