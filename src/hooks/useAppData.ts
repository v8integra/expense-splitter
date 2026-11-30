import { useEffect, useState } from 'react'
import { loadData, saveData, type LoadResult } from '../lib/storage.ts'
import type { AppData } from '../lib/types.ts'

export type Notice = 'broken' | 'unavailable' | 'saveFailed' | null

/**
 * The app's data, loaded once from localStorage and saved after every change.
 * The data as first loaded is never saved back, so broken saved data stays
 * in storage until the first real change replaces it.
 */
export function useAppData() {
  const [loaded] = useState<LoadResult>(() => loadData())
  const [data, setData] = useState<AppData>(loaded.data)
  const [notice, setNotice] = useState<Notice>(
    loaded.status === 'broken' || loaded.status === 'unavailable' ? loaded.status : null,
  )

  useEffect(() => {
    if (data === loaded.data) return
    if (!saveData(data)) setNotice('saveFailed')
  }, [data, loaded])

  return {
    data,
    update: (change: (current: AppData) => AppData) => setData(change),
    notice,
    dismissNotice: () => setNotice(null),
  }
}
