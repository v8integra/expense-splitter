import { useState } from 'react'
import { hrefFor } from '../hooks/useRoute.ts'
import type { Group } from '../lib/types.ts'
import GroupCard from './GroupCard.tsx'
import NewGroupForm from './NewGroupForm.tsx'

type Props = {
  groups: Group[]
  onCreate: (input: { name: string; memberNames: string[] }) => void
}

export default function GroupsPage({ groups, onCreate }: Props) {
  const [creating, setCreating] = useState(false)

  return (
    <section aria-labelledby="groups-heading">
      <div className="page-header">
        <h1 id="groups-heading">Groups</h1>
        <div className="row">
          <a className="header-link" href={hrefFor({ page: 'settings' })}>
            Settings
          </a>
          {groups.length > 0 && !creating && (
            <button type="button" className="button-primary" onClick={() => setCreating(true)}>
              New group
            </button>
          )}
        </div>
      </div>

      {creating && <NewGroupForm onCreate={onCreate} onCancel={() => setCreating(false)} />}

      {groups.length === 0 && !creating && (
        <div className="empty">
          <p>No groups yet. Make one for a trip, a shared flat or a dinner, and see who owes whom.</p>
          <button type="button" className="button-primary" onClick={() => setCreating(true)}>
            Create your first group
          </button>
        </div>
      )}

      {groups.length > 0 && (
        <ul className="cards">
          {groups.map((group) => (
            <GroupCard key={group.id} group={group} />
          ))}
        </ul>
      )}
    </section>
  )
}
