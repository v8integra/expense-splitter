import {
  addMember,
  deleteGroup,
  removeMember,
  renameGroup,
  renameMember,
  setCurrency,
} from '../lib/groups.ts'
import type { AppData, Group } from '../lib/types.ts'
import ConfirmButton from './ConfirmButton.tsx'
import GroupDetailsForm from './GroupDetailsForm.tsx'
import MemberList from './MemberList.tsx'

type Props = {
  group: Group
  update: (change: (data: AppData) => AppData) => void
  onDeleted: () => void
}

/** Rename, currency, people, and deleting the group. */
export default function GroupSettings({ group, update, onDeleted }: Props) {
  const id = group.id
  return (
    <div className="panel">
      <h2>Group settings</h2>
      <GroupDetailsForm
        key={`${group.name}|${group.currency}`}
        group={group}
        onSave={({ name, currency }) =>
          update((data) => setCurrency(renameGroup(data, id, name), id, currency))
        }
      />
      <MemberList
        group={group}
        onAdd={(name) => update((data) => addMember(data, id, name))}
        onRename={(memberId, name) => update((data) => renameMember(data, id, memberId, name))}
        onRemove={(memberId) => update((data) => removeMember(data, id, memberId))}
      />
      <div className="danger-zone">
        <ConfirmButton
          label="Delete group"
          question={`Delete ${group.name} and everything in it? This can't be undone.`}
          confirmLabel="Yes, delete group"
          onConfirm={() => {
            update((data) => deleteGroup(data, id))
            onDeleted()
          }}
        />
      </div>
    </div>
  )
}
