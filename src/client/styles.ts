import { HUD_MAX_HEIGHT_VAR, HUD_MIN_HEIGHT, HUD_VIEWPORT_MARGIN } from './position'

export const STYLES = `
.dsh-sticky-notes-anchor {
  display: block;
  width: 100%;
  height: 0;
  pointer-events: none;
}
.dsh-sticky-notes-root {
  position: fixed;
  z-index: 30;
  width: max-content;
  max-width: calc(100vw - 32px);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
  text-align: left;
}
.dsh-sticky-notes-card {
  box-sizing: border-box;
  width: min(360px, calc(100vw - 32px));
  max-height: min(540px, max(62vh, ${HUD_MIN_HEIGHT}px), calc(100vh - ${HUD_VIEWPORT_MARGIN * 2}px), var(${HUD_MAX_HEIGHT_VAR}, 100vh));
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid color-mix(in oklab, #f3c44b 38%, var(--dsw-alias-border-l3, rgba(0, 0, 0, 0.12)));
  background: color-mix(in oklab, var(--dsw-alias-bg-layer-2, #fffdf5) 86%, #f3c44b 14%);
  box-shadow: 0 10px 28px color-mix(in oklab, #000 18%, transparent), 0 2px 6px color-mix(in oklab, #000 10%, transparent);
  color: var(--dsw-alias-label-primary, #1f2328);
  overflow: hidden;
}
.dsh-sticky-notes-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid color-mix(in oklab, #f3c44b 38%, var(--dsw-alias-border-l3, rgba(0, 0, 0, 0.12)));
  background: color-mix(in oklab, var(--dsw-alias-bg-layer-2, #fffdf5) 86%, #f3c44b 14%);
  color: var(--dsw-alias-label-primary, #1f2328);
  box-shadow: 0 6px 18px color-mix(in oklab, #000 16%, transparent);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  touch-action: none;
  user-select: none;
}
.dsh-sticky-notes-pill:hover {
  background: color-mix(in oklab, var(--dsw-alias-bg-layer-2, #fffdf5) 78%, #f3c44b 22%);
}
.dsh-sticky-notes-pill-count {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  opacity: 0.65;
}
.dsh-sticky-notes-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: none;
  cursor: grab;
  user-select: none;
  touch-action: none;
}
.dsh-sticky-notes-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.02em;
  opacity: 0.82;
}
.dsh-sticky-notes-label svg {
  flex: none;
}
.dsh-sticky-notes-count {
  font-weight: 500;
  opacity: 0.7;
  white-space: nowrap;
}
.dsh-sticky-notes-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
}
.dsh-sticky-notes-card button {
  font: inherit;
}
.dsh-sticky-notes-ghost {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 3px 7px;
  border-radius: 7px;
  font-size: 12px;
  line-height: 1.4;
  opacity: 0.8;
  white-space: nowrap;
}
.dsh-sticky-notes-ghost:hover:not(:disabled) {
  opacity: 1;
  background: color-mix(in oklab, currentColor 10%, transparent);
}
.dsh-sticky-notes-ghost:disabled {
  opacity: 0.35;
  cursor: default;
}
.dsh-sticky-notes-primary {
  appearance: none;
  border: 0;
  cursor: pointer;
  padding: 4px 11px;
  border-radius: 8px;
  background: var(--dsw-alias-brand-primary, #111);
  color: var(--dsw-alias-label-primary-inverted, #fff);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}
.dsh-sticky-notes-primary:hover {
  opacity: 0.9;
}
.dsh-sticky-notes-danger {
  appearance: none;
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 3px 7px;
  border-radius: 7px;
  color: var(--dsw-alias-state-error-primary, #c0392b);
  font-size: 12px;
  white-space: nowrap;
}
.dsh-sticky-notes-danger:hover {
  background: color-mix(in oklab, var(--dsw-alias-state-error-primary, #c0392b) 12%, transparent);
}
.dsh-sticky-notes-ghost:focus-visible,
.dsh-sticky-notes-primary:focus-visible,
.dsh-sticky-notes-danger:focus-visible,
.dsh-sticky-notes-pill:focus-visible,
.dsh-sticky-notes-copy:focus-visible,
.dsh-sticky-notes-row-main:focus-visible,
.dsh-sticky-notes-chip:focus-visible,
.dsh-sticky-notes-import:focus-within {
  outline: 2px solid var(--dsw-alias-brand-primary-new-colorprimary-new-color, #4176e6);
  outline-offset: 1px;
}
.dsh-sticky-notes-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}
.dsh-sticky-notes-note-title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.dsh-sticky-notes-tag {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  background: color-mix(in oklab, currentColor 11%, transparent);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 0.02em;
  opacity: 0.78;
}
.dsh-sticky-notes-note-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dsh-sticky-notes-code {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.dsh-sticky-notes-code pre {
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: color-mix(in oklab, currentColor 10%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dsh-sticky-notes-copy {
  appearance: none;
  border: 1px solid color-mix(in oklab, currentColor 22%, transparent);
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 3px 9px;
  border-radius: 7px;
  font-size: 12px;
}
.dsh-sticky-notes-copy:hover {
  background: color-mix(in oklab, currentColor 8%, transparent);
}
.dsh-sticky-notes-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: none;
}
.dsh-sticky-notes-foot button {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 3px 7px;
  border-radius: 7px;
  font-size: 12px;
  white-space: nowrap;
}
.dsh-sticky-notes-foot button:hover:not(:disabled) {
  background: color-mix(in oklab, currentColor 10%, transparent);
}
.dsh-sticky-notes-foot button:disabled {
  opacity: 0.35;
  cursor: default;
}
.dsh-sticky-notes-counter {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  opacity: 0.7;
  white-space: nowrap;
}
.dsh-sticky-notes-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.dsh-sticky-notes-empty p,
.dsh-sticky-notes-empty-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  opacity: 0.78;
}
.dsh-sticky-notes-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
  flex: none;
}
.dsh-sticky-notes-filters,
.dsh-sticky-notes-segment {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
  flex: none;
}
.dsh-sticky-notes-chip {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  padding: 3px 9px;
  border-radius: 999px;
  cursor: pointer;
  opacity: 0.72;
  white-space: nowrap;
}
.dsh-sticky-notes-chip:hover {
  opacity: 1;
  background: color-mix(in oklab, currentColor 8%, transparent);
}
.dsh-sticky-notes-chip[aria-pressed='true'] {
  opacity: 1;
  font-weight: 600;
  background: color-mix(in oklab, currentColor 13%, transparent);
  border-color: color-mix(in oklab, currentColor 24%, transparent);
}
.dsh-sticky-notes-chip-count {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  opacity: 0.65;
}
.dsh-sticky-notes-import {
  position: relative;
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  padding: 3px 7px;
  border-radius: 7px;
  font-size: 12px;
  line-height: 1.4;
  opacity: 0.8;
  cursor: pointer;
  white-space: nowrap;
}
.dsh-sticky-notes-import:hover {
  opacity: 1;
  background: color-mix(in oklab, currentColor 10%, transparent);
}
.dsh-sticky-notes-import input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.dsh-sticky-notes-notice {
  margin: 0;
  padding: 6px 8px;
  border-radius: 8px;
  background: color-mix(in oklab, currentColor 8%, transparent);
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.dsh-sticky-notes-notice-error {
  color: var(--dsw-alias-state-error-primary, #c0392b);
  background: color-mix(in oklab, var(--dsw-alias-state-error-primary, #c0392b) 10%, transparent);
}
.dsh-sticky-notes-list {
  margin: 0;
  padding: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
.dsh-sticky-notes-group + .dsh-sticky-notes-group {
  margin-top: 6px;
}
.dsh-sticky-notes-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 6px 2px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.03em;
  opacity: 0.68;
}
.dsh-sticky-notes-group-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.dsh-sticky-notes-row {
  display: flex;
  align-items: flex-start;
  gap: 2px;
  padding: 4px 0;
  border-bottom: 1px solid color-mix(in oklab, currentColor 12%, transparent);
}
.dsh-sticky-notes-row:last-child {
  border-bottom: 0;
}
.dsh-sticky-notes-row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 8px;
  text-align: left;
  font-size: 13px;
}
.dsh-sticky-notes-row-main:hover {
  background: color-mix(in oklab, currentColor 8%, transparent);
}
.dsh-sticky-notes-row-title {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.dsh-sticky-notes-row-body {
  max-width: 100%;
  font-size: 12px;
  opacity: 0.72;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-sticky-notes-row-actions {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  flex: none;
}
.dsh-sticky-notes-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}
.dsh-sticky-notes-category {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dsh-sticky-notes-field-label {
  font-size: 12px;
  font-weight: 600;
  opacity: 0.92;
}
.dsh-sticky-notes-editor label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  opacity: 0.92;
}
.dsh-sticky-notes-editor input,
.dsh-sticky-notes-editor textarea {
  box-sizing: border-box;
  width: 100%;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid color-mix(in oklab, currentColor 24%, transparent);
  background: color-mix(in oklab, var(--dsw-alias-bg-layer-2, #fff) 72%, transparent);
  color: inherit;
  font: inherit;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.5;
  resize: vertical;
}
.dsh-sticky-notes-editor-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
`

const STYLE_ID = 'dsh-sticky-notes'

export function ensureStyles(): void {
  if (document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`) !== null) return
  const tag = document.createElement('style')
  tag.dataset.pluginCss = STYLE_ID
  tag.textContent = STYLES
  document.head.appendChild(tag)
}
