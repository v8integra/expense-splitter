import { useState, type FormEvent } from 'react'
import { validateCurrency, validateGroupName } from '../lib/groups.ts'
import type { Group } from '../lib/types.ts'

type Props = {
  group: Group
  onSave: (changes: { name: string; currency: string }) => void
}

/** Rename the group and change its currency symbol. */
export default function GroupDetailsForm({ group, onSave }: Props) {
  const [name, setName] = useState(group.name)
  const [currency, setCurrency] = useState(group.currency)
  const [saved, setSaved] = useState(false)

  const nameError = validateGroupName(name)
  const currencyError = validateCurrency(currency)
  const changed = name.trim() !== group.name || currency.trim() !== group.currency

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (nameError || currencyError || !changed) return
    onSave({ name, currency })
    setSaved(true)
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="group-name">Group name</label>
        <input
          id="group-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setSaved(false)
          }}
          aria-invalid={nameError !== null}
          aria-describedby={nameError ? 'group-name-error' : undefined}
        />
        {nameError && (
          <p className="error" id="group-name-error">
            {nameError}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="group-currency">Currency symbol</label>
        <input
          id="group-currency"
          className="input-short"
          value={currency}
          onChange={(event) => {
            setCurrency(event.target.value)
            setSaved(false)
          }}
          aria-invalid={currencyError !== null}
          aria-describedby={currencyError ? 'group-currency-error' : undefined}
        />
        {currencyError && (
          <p className="error" id="group-currency-error">
            {currencyError}
          </p>
        )}
      </div>
      <div className="row">
        <button
          type="submit"
          className="button-primary"
          disabled={!changed || nameError !== null || currencyError !== null}
        >
          Save changes
        </button>
        <p className="muted" role="status">
          {saved && !changed ? 'Saved' : ''}
        </p>
      </div>
    </form>
  )
}
