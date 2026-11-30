import { formatAmount } from '../lib/money.ts'
import type { Shares } from '../lib/splits.ts'
import type { Member } from '../lib/types.ts'

type Props = {
  members: Member[]
  selectedIds: string[]
  onChange: (ids: string[]) => void
  shares: Shares | null // null until the amount is valid
  currency: string
  error: string | null
}

/** A checkbox per member, with each included member's share beside it. */
export default function EqualSplitFields({
  members,
  selectedIds,
  onChange,
  shares,
  currency,
  error,
}: Props) {
  const toggle = (id: string, checked: boolean) => {
    const next = checked ? [...selectedIds, id] : selectedIds.filter((other) => other !== id)
    // Keep group order, so the list reads the same as the members list.
    onChange(members.map((member) => member.id).filter((memberId) => next.includes(memberId)))
  }

  return (
    <fieldset aria-describedby={error ? 'split-error' : undefined}>
      <legend>Split equally between</legend>
      <ul className="split-list">
        {members.map((member) => {
          const checked = selectedIds.includes(member.id)
          const share = checked && shares ? shares[member.id] : undefined
          return (
            <li key={member.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => toggle(member.id, event.target.checked)}
                />
                {member.name}
              </label>
              <span className="share" aria-label={`${member.name}'s share`}>
                {share === undefined ? '—' : formatAmount(share, currency)}
              </span>
            </li>
          )
        })}
      </ul>
      {error && (
        <p className="error" id="split-error">
          {error}
        </p>
      )}
    </fieldset>
  )
}
