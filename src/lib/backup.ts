import { todayString } from './dates.ts'
import { parseAppData } from './storage.ts'
import type { AppData } from './types.ts'

// Export and import of all data as a JSON file. Import uses the same check
// as loading from storage, so a file the app wouldn't load is never accepted.

/** All data as readable JSON, ready to save as a file. */
export function exportJson(data: AppData): string {
  return `${JSON.stringify(data, null, 2)}\n`
}

/** "expense-splitter-backup-2026-11-30.json" */
export function backupFileName(now: Date = new Date()): string {
  return `expense-splitter-backup-${todayString(now)}.json`
}

export type BackupResult = { ok: true; data: AppData } | { ok: false; error: string }

/** Reads a backup file's text. Never throws. */
export function parseBackup(text: string): BackupResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, error: "That file isn't a JSON backup." }
  }
  const data = parseAppData(json)
  if (!data) {
    return {
      ok: false,
      error: "That file isn't an Expense Splitter backup, or it's damaged. Nothing was changed.",
    }
  }
  return { ok: true, data }
}

/** "2 groups, 5 expenses, 1 payment", for the confirm step. */
export function describeData(data: AppData): string {
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  const expenses = data.groups.reduce((total, group) => total + group.expenses.length, 0)
  const payments = data.groups.reduce((total, group) => total + group.payments.length, 0)
  return [
    count(data.groups.length, 'group'),
    count(expenses, 'expense'),
    count(payments, 'payment'),
  ].join(', ')
}
