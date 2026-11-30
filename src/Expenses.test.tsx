import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App.tsx'
import { todayString } from './lib/dates.ts'
import { loadData, saveData } from './lib/storage.ts'
import { addExpense, addPayment, makeGroup } from './test/makeGroup.ts'

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function leave(label: string) {
  fireEvent.blur(screen.getByLabelText(label))
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function shareOf(name: string) {
  return screen.getByLabelText(`${name}'s share`).textContent
}

function saveButton() {
  return screen.getByRole('button', { name: 'Save expense' })
}

/** Opens a saved trip with Alex, Sam and Jo. */
function openTrip(group = makeGroup(['Alex', 'Sam', 'Jo'])) {
  saveData({ version: 1, groups: [{ ...group, name: 'Ski Trip' }] })
  window.location.hash = '#/group/group'
  render(<App />)
}

describe('adding an expense', () => {
  beforeEach(() => {
    openTrip()
    click('Add expense')
  })

  it('starts with today’s date, the first member paying and everyone included', () => {
    expect(screen.getByLabelText('Date')).toHaveValue(todayString())
    expect(screen.getByLabelText('Paid by')).toHaveValue('Alex')
    for (const name of ['Alex', 'Sam', 'Jo']) {
      expect(screen.getByRole('checkbox', { name })).toBeChecked()
    }
  })

  it('keeps Save disabled until the form is valid', () => {
    expect(saveButton()).toBeDisabled()
    type('Description', 'Groceries')
    expect(saveButton()).toBeDisabled()
    type('Amount ($)', '10')
    expect(saveButton()).toBeEnabled()
  })

  it('previews each share live: $10 three ways', () => {
    expect(shareOf('Alex')).toBe('—')
    type('Amount ($)', '10')
    expect([shareOf('Alex'), shareOf('Sam'), shareOf('Jo')]).toEqual(['$3.34', '$3.33', '$3.33'])

    fireEvent.click(screen.getByRole('checkbox', { name: 'Jo' }))
    expect([shareOf('Alex'), shareOf('Sam'), shareOf('Jo')]).toEqual(['$5.00', '$5.00', '—'])
  })

  it('shows errors next to a field once you leave it', () => {
    type('Amount ($)', '12.345')
    expect(screen.queryByText('Enter an amount like 12.50.')).not.toBeInTheDocument()
    leave('Amount ($)')
    expect(screen.getByText('Enter an amount like 12.50.')).toBeInTheDocument()
    expect(screen.getByLabelText('Amount ($)')).toHaveAttribute('aria-invalid', 'true')

    leave('Description')
    expect(screen.getByText('Describe the expense.')).toBeInTheDocument()
  })

  it('needs at least one person in the split', () => {
    type('Description', 'Groceries')
    type('Amount ($)', '10')
    for (const name of ['Alex', 'Sam', 'Jo']) {
      fireEvent.click(screen.getByRole('checkbox', { name }))
    }
    expect(screen.getByText('Choose at least one person to split with.')).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()
  })

  it('saves the expense in cents and shows it in the list', () => {
    type('Description', 'Lift tickets')
    type('Amount ($)', '$1,234.56')
    type('Date', '2026-11-28')
    fireEvent.change(screen.getByLabelText('Paid by'), { target: { value: 'Sam' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Jo' }))
    click('Save expense')

    const list = screen.getByRole('list', { name: 'Expenses and payments' })
    const item = within(list).getByRole('listitem')
    expect(item).toHaveTextContent('Lift tickets')
    expect(item).toHaveTextContent('Nov 28, 2026 · Paid by Sam')
    expect(item).toHaveTextContent('$1,234.56')
    expect(screen.getByText('Group total').textContent).toBe('Group total $1,234.56')

    expect(loadData().data.groups[0]?.expenses[0]).toMatchObject({
      description: 'Lift tickets',
      amountCents: 123456,
      date: '2026-11-28',
      paidBy: 'Sam',
      split: { mode: 'equal', memberIds: ['Alex', 'Sam'] },
    })
  })

  it('cancels without saving', () => {
    type('Description', 'Groceries')
    type('Amount ($)', '10')
    click('Cancel')
    expect(screen.getByText(/No expenses yet/)).toBeInTheDocument()
    expect(loadData().data.groups[0]?.expenses).toHaveLength(0)
  })
})

describe('expense list', () => {
  it('shows expenses and payments newest first, with a running total', () => {
    let group = makeGroup(['Alex', 'Sam', 'Jo'])
    group = addExpense(group, 'Alex', 3000) // dated 2026-11-30
    group = addPayment(group, 'Sam', 'Alex', 1000) // dated 2026-11-30
    group = {
      ...group,
      expenses: [
        { ...group.expenses[0]!, description: 'Cabin' },
        {
          ...group.expenses[0]!,
          id: 'older',
          description: 'Gas',
          amountCents: 4500,
          date: '2026-11-27',
        },
      ],
    }
    openTrip(group)

    const items = within(screen.getByRole('list', { name: 'Expenses and payments' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent)
    expect(items).toEqual([
      'Sam paid AlexNov 30, 2026 · Payment$10.00Delete',
      'CabinNov 30, 2026 · Paid by Alex, split equally$30.00EditDelete',
      'GasNov 27, 2026 · Paid by Alex, split equally$45.00EditDelete',
    ])
    // Payments move money between people; they aren't spending, so the total leaves them out.
    expect(screen.getByText('Group total').textContent).toBe('Group total $75.00')
  })

  it('shows the new total and settle count on the group card', async () => {
    openTrip()
    click('Add expense')
    type('Description', 'Dinner')
    type('Amount ($)', '90')
    click('Save expense')

    // What the "← All groups" link does. jsdom fires hashchange a moment later.
    expect(screen.getByRole('link', { name: '← All groups' })).toHaveAttribute('href', '#/')
    window.location.hash = '#/'
    const card = await screen.findByRole('link', { name: /Ski Trip/ })
    expect(card).toHaveTextContent('3 members · $90.00 total')
    expect(card).toHaveTextContent('2 payments to settle')
  })
})
