import { LIMITS, removalBlocker } from '../lib/groups.ts'
import type { Group } from '../lib/types.ts'
import AddMemberForm from './AddMemberForm.tsx'
import MemberRow from './MemberRow.tsx'

type Props = {
  group: Group
  onAdd: (name: string) => void
  onRename: (memberId: string, name: string) => void
  onRemove: (memberId: string) => void
}

export default function MemberList({ group, onAdd, onRename, onRemove }: Props) {
  const names = group.members.map((member) => member.name)
  return (
    <section aria-labelledby="members-heading">
      <h3 id="members-heading">
        People{' '}
        <span className="muted">
          ({group.members.length} of {LIMITS.maxMembers})
        </span>
      </h3>
      <ul className="members">
        {group.members.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            otherNames={names.filter((name) => name !== member.name)}
            removalBlocker={removalBlocker(group, member.id)}
            onRename={(name) => onRename(member.id, name)}
            onRemove={() => onRemove(member.id)}
          />
        ))}
      </ul>
      <AddMemberForm memberNames={names} onAdd={onAdd} />
    </section>
  )
}
