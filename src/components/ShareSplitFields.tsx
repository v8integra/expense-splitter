import { useState } from 'react'
import { formatAmount } from '../lib/money.ts'
import { formatHundredths, type Shares } from '../lib/splits.ts'
import type { Member } from '../lib/types.ts'

type Props = {
  mode: 'exact' | 'percent'
  members: Member[]
  values: Record<string, string> // memberId -> text as typed
  onChange: (memberId: string, text: string) => void
  shareErrors: Record<string, string>
  preview: Shares | null
  remaining: number | null // cents (exact) or hundredths of a percent (percent)
  amountCents: number | null
  currency: string
}

/** A box per member for exact amounts or percentages, with a live counter. */
export default function ShareSplitFields({
  mode,
  members,
  values,
  onChange,
  shareErrors,
  preview,
  remaining,
  amountCents,
  currency,
}: Props) {
  // A box's error shows once you leave it, so "12." mid-typing isn't flagged.
  const [left, setLeft] = useState<Set<string>>(new Set())
  const isExact = mode === 'exact'
  const counter = counterText(mode, remaining, amountCents, currency)

  return (
    <fieldset>
      <legend>{isExact ? 'Amount for each person' : 'Percent for each person'}</legend>
      <ul className="split-list">
        {members.map((member) => {
          const id = `share-${member.id}`
          const error = left.has(member.id) ? (shareErrors[member.id] ?? null) : null
          const share = preview?.[member.id]
          return (
            <li key={member.id}>
              <label htmlFor={id} className="share-name">
                {member.name}
              </label>
              <div className="share-input">
                {isExact && <span aria-hidden="true">{currency}</span>}
                <input
                  id={id}
                  inputMode="decimal"
                  value={values[member.id] ?? ''}
                  placeholder={isExact ? '0.00' : '0'}
                  onChange={(event) => onChange(member.id, event.target.value)}
                  onBlur={() => setLeft((old) => new Set(old).add(member.id))}
                  aria-invalid={error !== null}
                  aria-describedby={error ? `${id}-error` : undefined}
                />
                {!isExact && <span aria-hidden="true">%</span>}
              </div>
              {!isExact && (
                <span className="share" aria-label={`${member.name}'s share`}>
                  {share === undefined ? '—' : formatAmount(share, currency)}
                </span>
              )}
              {error && (
                <p className="error share-error" id={`${id}-error`}>
                  {error}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <p className={`counter ${counter.done ? 'counter-done' : ''}`} role="status">
        {counter.text}
      </p>
    </fieldset>
  )
}

function counterText(
  mode: 'exact' | 'percent',
  remaining: number | null,
  amountCents: number | null,
  currency: string,
): { text: string; done: boolean } {
  if (mode === 'exact') {
    if (remaining === null) return { text: 'Enter the amount above to see what’s left.', done: false }
    if (remaining > 0) return { text: `${formatAmount(remaining, currency)} left to assign`, done: false }
    if (remaining < 0) return { text: `${formatAmount(-remaining, currency)} over the total`, done: false }
    return { text: `All ${formatAmount(amountCents ?? 0, currency)} assigned`, done: true }
  }
  if (remaining === null || remaining === 0) return { text: 'All 100% assigned', done: true }
  if (remaining > 0) return { text: `${formatHundredths(remaining)}% left to assign`, done: false }
  return { text: `${formatHundredths(remaining)}% over 100%`, done: false }
}
