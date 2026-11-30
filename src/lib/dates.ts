// Dates are local "YYYY-MM-DD" strings. These helpers do the little date
// work the app needs without a date library.

/** True for a real calendar date written "YYYY-MM-DD" ("2026-02-30" is not one). */
export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

/** Today's date where the user is, as "YYYY-MM-DD". */
export function todayString(now: Date = new Date()): string {
  const year = now.getFullYear().toString().padStart(4, '0')
  const month = (now.getMonth() + 1).toString().padStart(2, '0')
  const day = now.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

const DISPLAY = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "2026-11-30" -> "Nov 30, 2026". Done in UTC so the day never shifts. */
export function formatDate(date: string): string {
  if (!isDate(date)) return date
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return DISPLAY.format(new Date(Date.UTC(year, month - 1, day)))
}
