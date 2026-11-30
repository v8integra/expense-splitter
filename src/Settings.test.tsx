import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import { exportJson } from './lib/backup.ts'
import { loadData, saveData } from './lib/storage.ts'
import type { AppData } from './lib/types.ts'
import { addExpense, makeGroup } from './test/makeGroup.ts'

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function chooseFile(name: string, text: string) {
  const file = new File([text], name, { type: 'application/json' })
  fireEvent.change(screen.getByLabelText('Backup file to import'), { target: { files: [file] } })
}

/** What's saved now: a ski trip with one expense. */
function current(): AppData {
  const trip = addExpense(makeGroup(['Alex', 'Sam']), 'Alex', 3000)
  return { version: 1, groups: [{ ...trip, name: 'Ski Trip' }] }
}

/** A different backup: a flat with two groups' worth of data. */
function backup(): AppData {
  const flat = { ...addExpense(makeGroup(['Kim', 'Lee']), 'Kim', 5000), name: 'Flat' }
  const dinner = { ...makeGroup(['Jo', 'Pat']), id: 'dinner', name: 'Dinner club' }
  return { version: 1, groups: [flat, dinner] }
}

function openSettings(data: AppData = current()) {
  saveData(data)
  window.location.hash = '#/settings'
  render(<App />)
}

describe('settings page', () => {
  it('opens from a link on the Groups page', async () => {
    saveData(current())
    render(<App />)
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '#/settings')
    window.location.hash = '#/settings'
    expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeInTheDocument()
  })
})

describe('export', () => {
  let saved: Blob | null
  let fileName: string | null

  beforeEach(() => {
    saved = null
    fileName = null
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob
      return 'blob:backup'
    })
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      fileName = this.download
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('downloads every group as a dated JSON file', async () => {
    openSettings()
    click('Export JSON')

    expect(fileName).toMatch(/^expense-splitter-backup-\d{4}-\d{2}-\d{2}\.json$/)
    expect(await saved?.text()).toBe(exportJson(current()))
    expect(screen.getByRole('status')).toHaveTextContent(`Saved ${fileName}.`)
  })
})

describe('import', () => {
  it('asks before replacing, then replaces everything', async () => {
    openSettings()
    chooseFile('backup.json', exportJson(backup()))

    expect(
      await screen.findByText(
        /Replace all your data \(1 group, 1 expense, 0 payments\) with backup\.json \(2 groups, 1 expense, 0 payments\)\?/,
      ),
    ).toBeInTheDocument()
    expect(loadData().data).toEqual(current())

    click('Yes, replace my data')
    expect(loadData().data).toEqual(backup())
    expect(screen.getByRole('status')).toHaveTextContent(
      'Imported backup.json: 2 groups, 1 expense, 0 payments.',
    )
  })

  it('changes nothing if you cancel', async () => {
    openSettings()
    chooseFile('backup.json', exportJson(backup()))
    await screen.findByRole('group', { name: 'Confirm import' })
    click('Cancel')
    expect(screen.queryByRole('group', { name: 'Confirm import' })).not.toBeInTheDocument()
    expect(loadData().data).toEqual(current())
  })

  it('rejects a file that isn’t a backup and changes nothing', async () => {
    openSettings()
    chooseFile('notes.json', '{"title": "My notes"}')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That file isn't an Expense Splitter backup, or it's damaged. Nothing was changed.",
    )
    expect(screen.queryByRole('button', { name: 'Yes, replace my data' })).not.toBeInTheDocument()
    expect(loadData().data).toEqual(current())
  })

  it('rejects a file that isn’t JSON at all', async () => {
    openSettings()
    chooseFile('photo.json', 'not json')
    expect(await screen.findByRole('alert')).toHaveTextContent("That file isn't a JSON backup.")
  })

  it('shows the imported groups on the Groups page', async () => {
    openSettings()
    chooseFile('backup.json', exportJson(backup()))
    await screen.findByRole('group', { name: 'Confirm import' })
    click('Yes, replace my data')

    window.location.hash = '#/'
    expect(await screen.findByRole('link', { name: /Flat/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Dinner club/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ski Trip/ })).not.toBeInTheDocument()
  })
})

describe('clear all data', () => {
  it('asks first, then deletes everything', () => {
    openSettings()
    click('Clear all data')
    expect(screen.getByText(/Delete everything \(1 group, 1 expense, 0 payments\)\?/)).toBeInTheDocument()
    click('Cancel')
    expect(loadData().data).toEqual(current())

    click('Clear all data')
    click('Yes, clear everything')
    expect(loadData().data).toEqual({ version: 1, groups: [] })
    expect(screen.getByRole('status')).toHaveTextContent('All data cleared.')
  })
})
