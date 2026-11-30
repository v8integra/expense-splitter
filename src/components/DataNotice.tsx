import type { Notice } from '../hooks/useAppData.ts'

const MESSAGES: Record<Exclude<Notice, null>, string> = {
  broken: "Your saved data couldn't be read, so the app started fresh.",
  unavailable:
    "This browser is blocking storage, so changes won't be kept after you close the page.",
  saveFailed: "Your last change couldn't be saved. Storage may be full or blocked.",
}

type Props = { notice: Notice; onDismiss: () => void }

export default function DataNotice({ notice, onDismiss }: Props) {
  if (notice === null) return null
  return (
    <div className="notice" role="status">
      <p>{MESSAGES[notice]}</p>
      <button type="button" className="button-quiet" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  )
}
