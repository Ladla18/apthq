import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Info } from 'lucide-react'

const TIP_WIDTH = 248
const EDGE_GAP = 8

/** Small "i" icon that shows a tooltip on hover or keyboard focus. Rendered in a portal so cards never clip it. */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tipId = useId()
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  const show = () => {
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return
    const half = TIP_WIDTH / 2 + EDGE_GAP
    const center = rect.left + rect.width / 2
    setPos({
      top: rect.bottom + 6,
      left: Math.min(Math.max(center, half), window.innerWidth - half),
    })
  }
  const hide = () => setPos(null)

  useEffect(() => {
    if (!pos) return
    window.addEventListener('scroll', hide, true)
    return () => window.removeEventListener('scroll', hide, true)
  }, [pos])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-describedby={pos ? tipId : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border-none bg-transparent p-0 text-[var(--text3)] transition-colors hover:text-[var(--text)] focus-visible:text-[var(--text)]"
      >
        <Info size={13} strokeWidth={1.75} />
      </button>
      {pos &&
        createPortal(
          <div
            id={tipId}
            role="tooltip"
            style={{ top: pos.top, left: pos.left, width: TIP_WIDTH }}
            className="pointer-events-none fixed z-[300] -translate-x-1/2 rounded-lg border border-[var(--border2)] bg-[var(--s3)] px-3 py-2 text-[11px] leading-snug text-[var(--text2)] shadow-lg"
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}
