import { useRef, useState, type ChangeEvent } from 'react'
import { downloadTextFile } from '../browser/download.ts'
import { hrefFor } from '../hooks/useRoute.ts'
import { backupFileName, describeData, exportJson, parseBackup } from '../lib/backup.ts'
import { emptyData } from '../lib/storage.ts'
import type { AppData } from '../lib/types.ts'
import ConfirmButton from './ConfirmButton.tsx'

type Props = {
  data: AppData
  update: (change: (data: AppData) => AppData) => void
}

type Pending = { fileName: string; data: AppData }

/** Export a backup, import one, or clear everything. */
export default function SettingsPage({ data, update }: Props) {
  const [pending, setPending] = useState<Pending | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const exportData = () => {
    const fileName = backupFileName()
    downloadTextFile(fileName, exportJson(data))
    setMessage(`Saved ${fileName}.`)
  }

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // so choosing the same file again still works
    setPending(null)
    setError(null)
    setMessage('')
    if (!file) return

    const result = parseBackup(await file.text())
    if (result.ok) setPending({ fileName: file.name, data: result.data })
    else setError(result.error)
  }

  const replaceWithBackup = () => {
    if (!pending) return
    const imported = pending.data
    update(() => imported)
    setPending(null)
    setMessage(`Imported ${pending.fileName}: ${describeData(imported)}.`)
  }

  const clearAll = () => {
    update(() => emptyData())
    setPending(null)
    setMessage('All data cleared.')
  }

  return (
    <section aria-labelledby="settings-page-heading">
      <a className="back" href={hrefFor({ page: 'groups' })}>
        ← All groups
      </a>
      <h1 id="settings-page-heading">Settings</h1>
      <p className="muted">
        Everything is saved in this browser only. Export a backup to keep a copy or move it to
        another device.
      </p>

      <section className="panel" aria-labelledby="export-heading">
        <h2 id="export-heading">Export</h2>
        <p>Download all your groups, expenses and payments as a JSON file ({describeData(data)}).</p>
        <button type="button" className="button-primary" onClick={exportData}>
          Export JSON
        </button>
      </section>

      <section className="panel" aria-labelledby="import-heading">
        <h2 id="import-heading">Import</h2>
        <p>Load a backup file. It replaces everything here, so you'll be asked first.</p>
        <label htmlFor="import-file" className="visually-hidden">
          Backup file to import
        </label>
        <input
          id="import-file"
          ref={fileInput}
          className="visually-hidden"
          type="file"
          accept="application/json,.json"
          onChange={chooseFile}
        />
        <button type="button" onClick={() => fileInput.current?.click()}>
          Import JSON
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {pending && (
          <div className="confirm" role="group" aria-label="Confirm import">
            <p>
              Replace all your data ({describeData(data)}) with {pending.fileName} (
              {describeData(pending.data)})? This can't be undone.
            </p>
            <div className="row">
              <button type="button" className="button-danger" onClick={replaceWithBackup}>
                Yes, replace my data
              </button>
              <button type="button" autoFocus onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="clear-heading">
        <h2 id="clear-heading">Clear all data</h2>
        <p>Delete every group, expense and payment from this browser.</p>
        <ConfirmButton
          label="Clear all data"
          question={`Delete everything (${describeData(data)})? This can't be undone. Export a backup first if you might want it.`}
          confirmLabel="Yes, clear everything"
          onConfirm={clearAll}
        />
      </section>

      <p className="muted" role="status">
        {message}
      </p>
    </section>
  )
}
