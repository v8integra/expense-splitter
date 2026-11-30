import { useState, type FormEvent } from 'react'
import { LIMITS, validateGroupName, validateMemberName } from '../lib/groups.ts'

type Props = {
  onCreate: (input: { name: string; memberNames: string[] }) => void
  onCancel: () => void
}

export default function NewGroupForm({ onCreate, onCancel }: Props) {
  const [name, setName] = useState('')
  const [memberNames, setMemberNames] = useState(['', ''])
  const [showErrors, setShowErrors] = useState(false)

  const nameError = validateGroupName(name)
  const memberErrors = memberNames.map((memberName, index) =>
    validateMemberName(
      memberName,
      memberNames.filter((_, other) => other !== index),
    ),
  )
  const isValid = nameError === null && memberErrors.every((error) => error === null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isValid) onCreate({ name, memberNames })
    else setShowErrors(true)
  }

  const setMemberName = (index: number, value: string) =>
    setMemberNames((names) => names.map((old, i) => (i === index ? value : old)))

  const shownNameError = showErrors ? nameError : null

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>New group</h2>
      <div className="field">
        <label htmlFor="new-group-name">Group name</label>
        <input
          id="new-group-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Denver Ski Trip"
          autoFocus
          aria-invalid={shownNameError !== null}
          aria-describedby={shownNameError ? 'new-group-name-error' : undefined}
        />
        {shownNameError && (
          <p className="error" id="new-group-name-error">
            {shownNameError}
          </p>
        )}
      </div>

      <fieldset>
        <legend>
          People ({LIMITS.minMembers}–{LIMITS.maxMembers})
        </legend>
        {memberNames.map((memberName, index) => {
          const id = `new-member-${index}`
          const error = showErrors ? (memberErrors[index] ?? null) : null
          return (
            <div className="field" key={index}>
              <label htmlFor={id}>Person {index + 1}</label>
              <div className="row">
                <input
                  id={id}
                  value={memberName}
                  onChange={(event) => setMemberName(index, event.target.value)}
                  aria-invalid={error !== null}
                  aria-describedby={error ? `${id}-error` : undefined}
                />
                {memberNames.length > LIMITS.minMembers && (
                  <button
                    type="button"
                    className="button-quiet"
                    aria-label={`Remove person ${index + 1}`}
                    onClick={() => setMemberNames((names) => names.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                )}
              </div>
              {error && (
                <p className="error" id={`${id}-error`}>
                  {error}
                </p>
              )}
            </div>
          )
        })}
        {memberNames.length < LIMITS.maxMembers && (
          <button type="button" onClick={() => setMemberNames((names) => [...names, ''])}>
            Add another person
          </button>
        )}
      </fieldset>

      <div className="row">
        <button type="submit" className="button-primary">
          Create group
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
