import { computeBalances, describeBalance } from '../lib/balances.ts'
import type { Group } from '../lib/types.ts'

/** Each member's net balance: gets back (green), owes (red) or Settled. */
export default function BalancesTab({ group }: { group: Group }) {
  const balances = computeBalances(group)

  return (
    <div className="panel">
      <h2>Balances</h2>
      <p className="muted">
        What each person gets back or owes after every expense and payment so far.
      </p>
      <ul className="balance-list" aria-label="Balances">
        {group.members.map((member) => {
          const { status, text } = describeBalance(balances[member.id] ?? 0, group.currency)
          return (
            <li key={member.id} className="balance">
              <span className="balance-name">{member.name}</span>
              <span className={`balance-amount balance-${status}`}>{text}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
