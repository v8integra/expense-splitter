import { useState } from 'react'

type Props = {
  label: string // the first button, e.g. "Delete group"
  question: string // asked before acting, e.g. "Delete Ski Trip?"
  confirmLabel: string // e.g. "Yes, delete"
  onConfirm: () => void
  ariaLabel?: string // a fuller name when the label is short, e.g. "Delete Groceries"
  className?: string // for the first button; defaults to the red danger style
}

/** A button that asks "are you sure?" in place before it acts. */
export default function ConfirmButton({
  label,
  question,
  confirmLabel,
  onConfirm,
  ariaLabel,
  className = 'button-danger',
}: Props) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <button
        type="button"
        className={className}
        aria-label={ariaLabel}
        onClick={() => setAsking(true)}
      >
        {label}
      </button>
    )
  }
  return (
    <div className="confirm" role="group" aria-label={question}>
      <p>{question}</p>
      <div className="row">
        <button type="button" className="button-danger" onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" autoFocus onClick={() => setAsking(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}
