import { useState } from 'react'

type Props = {
  label: string // the first button, e.g. "Delete group"
  question: string // asked before acting, e.g. "Delete Ski Trip?"
  confirmLabel: string // e.g. "Yes, delete"
  onConfirm: () => void
}

/** A button that asks "are you sure?" in place before it acts. */
export default function ConfirmButton({ label, question, confirmLabel, onConfirm }: Props) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <button type="button" className="button-danger" onClick={() => setAsking(true)}>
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
