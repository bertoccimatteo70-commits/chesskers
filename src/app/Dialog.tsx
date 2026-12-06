import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export type DialogProps = {
  title: string
  message?: ReactNode
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
  /** The confirm action is destructive (resign, delete, clear). */
  danger?: boolean
  confirmIcon?: ReactNode
}

/**
 * One in-app dialog for every confirmation. It replaces window.confirm, which
 * is suppressed inside the Android WebView, and keeps keyboard focus inside
 * the dialog instead of letting it fall back to the board behind it.
 */
export function Dialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger = false,
  confirmIcon,
}: DialogProps) {
  const panel = useRef<HTMLDivElement>(null)
  const previous = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const messageId = useId()

  useEffect(() => {
    previous.current = document.activeElement as HTMLElement | null
    const node = panel.current
    const focusables = () =>
      Array.from(
        node?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.offsetParent !== null)

    // Delay one frame so the dialog exists before moving focus.
    const timer = window.setTimeout(() => {
      const first = focusables()[0]
      first?.focus()
    }, 0)

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', onKey)
      previous.current?.focus?.()
    }
  }, [onCancel])

  return createPortal(
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
    >
      <div
        ref={panel}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? messageId : undefined}
      >
        <h2 id={titleId}>{title}</h2>
        {message && (
          <p id={messageId} className="dialog-message">
            {message}
          </p>
        )}
        <div className="dialog-actions">
          <button className="primary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            className={danger ? 'ghost dialog-danger' : 'ghost'}
            onClick={onConfirm}
            data-autofocus={danger ? undefined : true}
          >
            {confirmIcon}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
