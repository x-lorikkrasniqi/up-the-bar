import { useLayoutEffect, useRef, type ReactNode } from 'react'
import './Sheet.css'

interface Props {
  /** Read out when the sheet opens. */
  label: string
  onClose: () => void
  children: ReactNode
}

/** A panel that slides up from the bottom. Show it to open it, remove it to close it. */
export function Sheet({ label, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  // A modal dialog keeps the focus inside and gives it back when it closes.
  // A layout effect, because it must close before React takes it off the page.
  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    // The panel is still below the screen. Without this, the browser scrolls the whole sheet up to it.
    panel.current?.focus({ preventScroll: true })
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      {/* The page's own strip is below an open sheet, so iOS cannot see it. */}
      <div className="top-strip" aria-hidden="true" />
      <button type="button" className="sheet-shade" aria-label="Close" onClick={onClose} />
      <div ref={panel} className="sheet-panel" tabIndex={-1}>
        {children}
      </div>
    </dialog>
  )
}
