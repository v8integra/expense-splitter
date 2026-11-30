import { useState, type FormEvent } from 'react'
import { LIMITS, validateMemberName } from '../lib/groups.ts'

type Props = {
  memberNames: string[]
  onAdd: (name: string) => void
}

export default function AddMemberForm({ memberNames, onAdd }: Props) {
  const [name, setName] = useState('')
  const [showError, setShowError] = useState(false)

  if (memberNames.length >= LIMITS.maxMembers) {
    return <p className="hint">This group has the most people it can have ({LIMITS.maxMembers}).</p>
  }

  const error = validateMemberName(name, memberNames)
  const shownError = showError ? error : null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (error) {
      setShowError(true)
      return
    }
    onAdd(name)
    setName('')
    setShowError(false)
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="add-member-name">Add a person</label>
      <div className="row">
        <input
          id="add-member-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={shownError !== null}
          aria-describedby={shownError ? 'add-member-error' : undefined}
        />
        <button type="submit">Add</button>
      </div>
      {shownError && (
        <p className="error" id="add-member-error">
          {shownError}
        </p>
      )}
    </form>
  )
}
