import { computeShares } from './splits.ts'
import type { AppData, Expense, Group, Member, Payment, Split } from './types.ts'

export const STORAGE_KEY = 'expense-splitter:v1'

export type LoadResult =
  | { status: 'ok'; data: AppData } // saved data loaded
  | { status: 'empty'; data: AppData } // nothing saved yet: first visit
  | { status: 'broken'; data: AppData } // saved data unreadable: starting fresh
  | { status: 'unavailable'; data: AppData } // the browser blocked storage

export function emptyData(): AppData {
  return { version: 1, groups: [] }
}

/**
 * Reads the saved data. Never throws: anything missing, unreadable or
 * blocked gives fresh, empty data and a status saying why, so the app can
 * show a small notice. Loading never writes, so broken data stays in
 * storage until the app's first save replaces it.
 */
export function loadData(storage: Storage = localStorage): LoadResult {
  let raw: string | null
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return { status: 'unavailable', data: emptyData() }
  }
  if (raw === null) return { status: 'empty', data: emptyData() }

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return { status: 'broken', data: emptyData() }
  }
  const data = parseAppData(json)
  return data ? { status: 'ok', data } : { status: 'broken', data: emptyData() }
}

/** Saves all data. Returns false if the browser refused (blocked or full). */
export function saveData(data: AppData, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

/**
 * Checks that a parsed JSON value really is AppData and returns a clean
 * copy (unknown fields dropped), or null if anything is wrong. Import
 * (slice 9) uses this too.
 *
 * It checks what would break the money math or crash the app: types,
 * integer cents, real dates, splits that add up to their expense, and every
 * id pointing at a member of the same group. Length and count limits on
 * names are the forms' job, so data the app itself saved always loads.
 */
export function parseAppData(value: unknown): AppData | null {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.groups)) return null
  const groups = mapAll(value.groups, parseGroup)
  if (!groups || !allUnique(groups.map((group) => group.id))) return null
  return { version: 1, groups }
}

function parseGroup(value: unknown): Group | null {
  if (!isRecord(value)) return null
  const { id, name, currency, createdAt } = value
  if (!isId(id) || !isText(name) || !isText(currency) || !isText(createdAt)) return null
  if (!Array.isArray(value.members) || !Array.isArray(value.expenses) || !Array.isArray(value.payments)) {
    return null
  }

  const members = mapAll(value.members, parseMember)
  if (!members || !allUnique(members.map((member) => member.id))) return null
  const memberOrder = members.map((member) => member.id)
  const isMember = (memberId: string) => memberOrder.includes(memberId)

  const expenses = mapAll(value.expenses, (item) => parseExpense(item, memberOrder, isMember))
  const payments = mapAll(value.payments, (item) => parsePayment(item, isMember))
  if (!expenses || !payments) return null
  if (!allUnique([...expenses.map((e) => e.id), ...payments.map((p) => p.id)])) return null

  return { id, name, currency, members, expenses, payments, createdAt }
}

function parseMember(value: unknown): Member | null {
  if (!isRecord(value) || !isId(value.id) || !isText(value.name)) return null
  return { id: value.id, name: value.name }
}

function parseExpense(
  value: unknown,
  memberOrder: string[],
  isMember: (id: string) => boolean,
): Expense | null {
  if (!isRecord(value)) return null
  const { id, description, amountCents, date, paidBy, createdAt } = value
  if (!isId(id) || !isText(description) || !isCents(amountCents) || !isDate(date)) return null
  if (!isId(paidBy) || !isMember(paidBy) || !isText(createdAt)) return null

  const split = parseSplit(value.split)
  if (!split || !computeShares(amountCents, split, memberOrder).ok) return null
  return { id, description, amountCents, date, paidBy, split, createdAt }
}

function parseSplit(value: unknown): Split | null {
  if (!isRecord(value)) return null
  switch (value.mode) {
    case 'equal': {
      const ids = value.memberIds
      if (!Array.isArray(ids) || !ids.every(isId)) return null
      return { mode: 'equal', memberIds: [...ids] }
    }
    case 'exact': {
      const shares = parseNumberRecord(value.shares)
      return shares ? { mode: 'exact', shares } : null
    }
    case 'percent': {
      const percents = parseNumberRecord(value.percents)
      return percents ? { mode: 'percent', percents } : null
    }
    default:
      return null
  }
}

function parsePayment(value: unknown, isMember: (id: string) => boolean): Payment | null {
  if (!isRecord(value)) return null
  const { id, from, to, amountCents, date } = value
  if (!isId(id) || !isCents(amountCents) || !isDate(date)) return null
  if (!isId(from) || !isId(to) || from === to || !isMember(from) || !isMember(to)) return null
  return { id, from, to, amountCents, date }
}

/** Numbers by member id. The split check decides which numbers are valid. */
function parseNumberRecord(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null
  const result: Record<string, number> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== 'number') return null
    result[key] = entry
  }
  return result
}

/** Parses every item, or returns null if any one fails. */
function mapAll<T>(items: unknown[], parse: (item: unknown) => T | null): T[] | null {
  const result: T[] = []
  for (const item of items) {
    const parsed = parse(item)
    if (parsed === null) return null
    result.push(parsed)
  }
  return result
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

/** A positive whole number of cents. */
function isCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/** A real calendar date written "YYYY-MM-DD" ("2026-02-30" is not one). */
function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

function allUnique(ids: string[]): boolean {
  return new Set(ids).size === ids.length
}
