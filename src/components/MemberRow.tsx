import { useState, type FormEvent } from 'react'
import { validateMemberName } from '../lib/groups.ts'
import type { Member } from '../lib/types.ts'

type Props = {
  member: Member
  otherNames: string[] // everyone else's names, to keep names unique
  removalBlocker: string | null // why they can't be removed, if they can't
  onRename: (name: string) => void
  onRemove: () => void
}

export default function MemberRow({ member, otherNames, removalBlocker, onRename, onRemove }: Props) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(member.name)
  // Set when Remove is pressed but blocked. The message shown is always the
  // current reason, so it disappears once the member can be removed.
  const [askedToRemove, setAskedToRemove] = useState(false)

  const error = validateMemberName(name, otherNames)
  const inputId = `member-name-${member.id}`

  const save = (event: FormEvent) => {
    event.preventDefault()
    if (error) return
    onRename(name)
    setEditing(false)
  }

  const remove = () => {
    if (removalBlocker) setAskedToRemove(true)
    else onRemove()
  }

  if (editing) {
    return (
      <li className="member">
        <form onSubmit={save} noValidate>
          <label htmlFor={inputId} className="visually-hidden">
            New name for {member.name}
          </label>
          <div className="row">
            <input
              id={inputId}
              value={name}
              autoFocus
              onChange={(event) => setName(event.target.value)}
              aria-invalid={error !== null}
              aria-describedby={error ? `${inputId}-error` : undefined}
            />
            <button type="submit" className="button-primary" disabled={error !== null}>
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setName(member.name)
                setEditing(false)
              }}
            >
              Cancel
            </button>
          </div>
          {error && (
            <p className="error" id={`${inputId}-error`}>
              {error}
            </p>
          )}
        </form>
      </li>
    )
  }

  return (
    <li className="member">
      <div className="row">
        <span className="member-name">{member.name}</span>
        <button
          type="button"
          className="button-quiet"
          aria-label={`Rename ${member.name}`}
          onClick={() => {
            setName(member.name)
            setAskedToRemove(false)
            setEditing(true)
          }}
        >
          Rename
        </button>
        <button
          type="button"
          className="button-quiet"
          aria-label={`Remove ${member.name}`}
          onClick={remove}
        >
          Remove
        </button>
      </div>
      {askedToRemove && removalBlocker && (
        <p className="hint" role="status">
          {removalBlocker}
        </p>
      )}
    </li>
  )
}
