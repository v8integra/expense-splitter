import { hrefFor } from '../hooks/useRoute.ts'
import { groupTotal, paymentsToSettle } from '../lib/groups.ts'
import { formatAmount } from '../lib/money.ts'
import type { Group } from '../lib/types.ts'

export default function GroupCard({ group }: { group: Group }) {
  const count = group.members.length
  const toSettle = paymentsToSettle(group)
  const total = formatAmount(groupTotal(group), group.currency)

  return (
    <li>
      <a className="card" href={hrefFor({ page: 'group', groupId: group.id })}>
        <h2>{group.name}</h2>
        <p className="muted">
          {count} {count === 1 ? 'member' : 'members'} · {total} total
        </p>
        <p className={toSettle === 0 ? 'status-settled' : 'status-owing'}>
          {toSettle === 0
            ? "You're all settled"
            : `${toSettle} ${toSettle === 1 ? 'payment' : 'payments'} to settle`}
        </p>
      </a>
    </li>
  )
}
