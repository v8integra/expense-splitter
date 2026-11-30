import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import { loadData, saveData } from './lib/storage.ts'
import type { Expense, Group } from './lib/types.ts'
import { addExpense, makeGroup } from './test/makeGroup.ts'

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function chooseMode(name: 'Equal' | 'Exact amounts' | 'Percentages') {
  fireEvent.click(screen.getByRole('radio', { name }))
}

function counter() {
  return screen.getByRole('status').textContent
}

function saveButton(name = 'Save expense') {
  return screen.getByRole('button', { name })
}

function openTrip(group: Group = makeGroup(['Alex', 'Sam', 'Jo'])) {
  saveData({ version: 1, groups: [{ ...group, name: 'Ski Trip' }] })
  window.location.hash = '#/group/group'
  render(<App />)
}

function startExpense(description: string, amount: string) {
  click('Add expense')
  type('Description', description)
  type('Amount ($)', amount)
}

function savedExpenses(): Expense[] {
  return loadData().data.groups[0]?.expenses ?? []
}

describe('exact split', () => {
  it('counts what’s left or over, and only saves when it adds up', () => {
    openTrip()
    startExpense('Groceries', '50')
    chooseMode('Exact amounts')

    expect(counter()).toBe('$50.00 left to assign')
    type('Alex', '20')
    expect(counter()).toBe('$30.00 left to assign')
    expect(saveButton()).toBeDisabled()

    type('Sam', '31')
    expect(counter()).toBe('$1.00 over the total')
    expect(saveButton()).toBeDisabled()

    type('Sam', '30')
    expect(counter()).toBe('All $50.00 assigned')
    expect(saveButton()).toBeEnabled()

    click('Save expense')
    expect(savedExpenses()[0]?.split).toEqual({
      mode: 'exact',
      shares: { Alex: 2000, Sam: 3000 },
    })
    expect(screen.getByText(/split by amounts/)).toBeInTheDocument()
  })

  it('marks a box that isn’t an amount once you leave it', () => {
    openTrip()
    startExpense('Groceries', '50')
    chooseMode('Exact amounts')
    type('Alex', 'lots')
    expect(screen.queryByText('Enter an amount like 12.50.')).not.toBeInTheDocument()
    fireEvent.blur(screen.getByLabelText('Alex'))
    expect(screen.getByText('Enter an amount like 12.50.')).toBeInTheDocument()
    expect(screen.getByLabelText('Alex')).toHaveAttribute('aria-invalid', 'true')
    expect(saveButton()).toBeDisabled()
  })
})

describe('percent split', () => {
  it('counts the percent left and previews each share: 33.33 / 33.33 / 33.34', () => {
    openTrip()
    startExpense('Cabin', '10')
    chooseMode('Percentages')

    expect(counter()).toBe('100% left to assign')
    type('Alex', '33.33')
    type('Sam', '33.33')
    expect(counter()).toBe('33.34% left to assign')
    expect(saveButton()).toBeDisabled()

    type('Jo', '33.34')
    expect(counter()).toBe('All 100% assigned')
    expect(
      ['Alex', 'Sam', 'Jo'].map((name) => screen.getByLabelText(`${name}'s share`).textContent),
    ).toEqual(['$3.33', '$3.33', '$3.34'])

    click('Save expense')
    expect(savedExpenses()[0]?.split).toEqual({
      mode: 'percent',
      percents: { Alex: 33.33, Sam: 33.33, Jo: 33.34 },
    })
  })

  it('says how far over 100% it is', () => {
    openTrip()
    startExpense('Cabin', '10')
    chooseMode('Percentages')
    type('Alex', '60')
    type('Sam', '50.5')
    expect(counter()).toBe('10.5% over 100%')
    expect(saveButton()).toBeDisabled()
  })
})

describe('switching split modes', () => {
  it('keeps what you typed in each mode', () => {
    openTrip()
    startExpense('Cabin', '10')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Jo' }))
    chooseMode('Exact amounts')
    type('Alex', '4')
    chooseMode('Percentages')
    type('Alex', '25')

    chooseMode('Exact amounts')
    expect(screen.getByLabelText('Alex')).toHaveValue('4')
    chooseMode('Equal')
    expect(screen.getByRole('checkbox', { name: 'Jo' })).not.toBeChecked()
    chooseMode('Percentages')
    expect(screen.getByLabelText('Alex')).toHaveValue('25')
  })
})

describe('editing an expense', () => {
  it('opens the form filled in and saves changes in place', () => {
    const group = addExpense(makeGroup(['Alex', 'Sam', 'Jo']), 'Sam', 3000)
    const original = group.expenses[0]!
    openTrip({ ...group, expenses: [{ ...original, description: 'Cabin' }] })

    click('Edit Cabin')
    expect(screen.getByRole('heading', { name: 'Edit expense' })).toBeInTheDocument()
    expect(screen.getByLabelText('Description')).toHaveValue('Cabin')
    expect(screen.getByLabelText('Amount ($)')).toHaveValue('30.00')
    expect(screen.getByLabelText('Paid by')).toHaveValue('Sam')

    type('Amount ($)', '45')
    click('Save changes')

    const list = screen.getByRole('list', { name: 'Expenses and payments' })
    expect(within(list).getByRole('listitem')).toHaveTextContent('$45.00')
    expect(savedExpenses()).toEqual([
      { ...original, description: 'Cabin', amountCents: 4500 },
    ])
  })

  it('fills in each person’s percent when editing a percent split', () => {
    const group = addExpense(makeGroup(['Alex', 'Sam', 'Jo']), 'Alex', 1000, {
      mode: 'percent',
      percents: { Alex: 12.5, Jo: 87.5 },
    })
    openTrip({ ...group, expenses: [{ ...group.expenses[0]!, description: 'Gas' }] })

    click('Edit Gas')
    expect(screen.getByRole('radio', { name: 'Percentages' })).toBeChecked()
    expect(screen.getByLabelText('Alex')).toHaveValue('12.5')
    expect(screen.getByLabelText('Sam')).toHaveValue('')
    expect(screen.getByLabelText('Jo')).toHaveValue('87.5')
    expect(counter()).toBe('All 100% assigned')
    expect(saveButton('Save changes')).toBeEnabled()
  })

  it('cancels without changing anything', () => {
    const group = addExpense(makeGroup(['Alex', 'Sam']), 'Alex', 3000)
    openTrip({ ...group, expenses: [{ ...group.expenses[0]!, description: 'Cabin' }] })
    click('Edit Cabin')
    type('Amount ($)', '99')
    click('Cancel')
    expect(savedExpenses()[0]?.amountCents).toBe(3000)
  })
})

describe('deleting an expense', () => {
  it('asks first, then removes it', () => {
    const group = addExpense(makeGroup(['Alex', 'Sam']), 'Alex', 3000)
    openTrip({ ...group, expenses: [{ ...group.expenses[0]!, description: 'Cabin' }] })

    click('Delete Cabin')
    expect(screen.getByText(/Delete “Cabin”\? This can't be undone\./)).toBeInTheDocument()
    click('Cancel')
    expect(savedExpenses()).toHaveLength(1)

    click('Delete Cabin')
    click('Yes, delete')
    expect(screen.getByText(/No expenses yet/)).toBeInTheDocument()
    expect(savedExpenses()).toHaveLength(0)
    expect(screen.getByText('Group total').textContent).toBe('Group total $0.00')
  })
})
