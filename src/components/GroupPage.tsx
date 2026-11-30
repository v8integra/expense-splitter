import { useState } from 'react'
import { hrefFor } from '../hooks/useRoute.ts'
import { groupTotal } from '../lib/groups.ts'
import { formatAmount } from '../lib/money.ts'
import type { AppData, Group } from '../lib/types.ts'
import BalancesTab from './BalancesTab.tsx'
import ExpensesTab from './ExpensesTab.tsx'
import GroupSettings from './GroupSettings.tsx'
import GroupTabs, { type Tab } from './GroupTabs.tsx'
import SettleUpTab from './SettleUpTab.tsx'

type TabId = 'expenses' | 'balances' | 'settle' | 'settings'

const TABS: Tab<TabId>[] = [
  { id: 'expenses', label: 'Expenses' },
  { id: 'balances', label: 'Balances' },
  { id: 'settle', label: 'Settle up' },
  { id: 'settings', label: 'Settings' },
]

type Props = {
  group: Group
  update: (change: (data: AppData) => AppData) => void
  onDeleted: () => void
}

export default function GroupPage({ group, update, onDeleted }: Props) {
  const [tab, setTab] = useState<TabId>('expenses')

  return (
    <section aria-labelledby="group-heading">
      <a className="back" href={hrefFor({ page: 'groups' })}>
        ← All groups
      </a>
      <h1 id="group-heading">{group.name}</h1>
      <p className="group-total">
        Group total <strong>{formatAmount(groupTotal(group), group.currency)}</strong>
      </p>

      <GroupTabs tabs={TABS} selected={tab} onSelect={setTab} label="Group sections" />
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'expenses' && <ExpensesTab group={group} update={update} />}
        {tab === 'balances' && <BalancesTab group={group} />}
        {tab === 'settle' && <SettleUpTab group={group} update={update} />}
        {tab === 'settings' && (
          <GroupSettings group={group} update={update} onDeleted={onDeleted} />
        )}
      </div>
    </section>
  )
}
