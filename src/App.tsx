import { useEffect } from 'react'
import DataNotice from './components/DataNotice.tsx'
import GroupPage from './components/GroupPage.tsx'
import GroupsPage from './components/GroupsPage.tsx'
import SettingsPage from './components/SettingsPage.tsx'
import { useAppData } from './hooks/useAppData.ts'
import { useRoute } from './hooks/useRoute.ts'
import { createGroup } from './lib/groups.ts'

export default function App() {
  const { data, update, notice, dismissNotice } = useAppData()
  const { route, navigate } = useRoute()

  const group =
    route.page === 'group' ? data.groups.find((g) => g.id === route.groupId) : undefined

  // The browser tab (and screen readers on page change) name the screen.
  const screenName = route.page === 'settings' ? 'Settings' : (group?.name ?? 'Groups')
  useEffect(() => {
    document.title = `${screenName} · Expense Splitter`
  }, [screenName])

  return (
    <main className="app">
      <DataNotice notice={notice} onDismiss={dismissNotice} />
      {route.page === 'settings' ? (
        <SettingsPage data={data} update={update} />
      ) : group ? (
        <GroupPage
          group={group}
          update={update}
          onDeleted={() => navigate({ page: 'groups' })}
        />
      ) : (
        <GroupsPage
          groups={data.groups}
          onCreate={(input) => {
            const created = createGroup(data, input)
            update(() => created.data)
            navigate({ page: 'group', groupId: created.group.id })
          }}
        />
      )}
    </main>
  )
}
