import { fireEvent, render, screen, type ByRoleMatcher } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import { saveData } from './lib/storage.ts'
import type { Group } from './lib/types.ts'
import { addExpense, addPayment, makeGroup } from './test/makeGroup.ts'

const ROLES: ByRoleMatcher[] = [
  'button',
  'link',
  'textbox',
  'checkbox',
  'radio',
  'combobox',
  'tab',
]

/**
 * Fails if any control on screen has no accessible name, or any input has no
 * label. `where` says which screen, so a failure points at it.
 */
function expectEverythingLabelled(where: string) {
  for (const role of ROLES) {
    const unnamed = screen.queryAllByRole(role, { name: '' })
    expect(unnamed.map((el) => el.outerHTML.slice(0, 80)), `${where}: unnamed ${String(role)}`)
      .toEqual([])
  }
  const unlabelled = [...document.querySelectorAll('input, select, textarea')].filter(
    (el) => (el as HTMLInputElement).labels?.length === 0 && !el.getAttribute('aria-label'),
  )
  expect(unlabelled.map((el) => el.outerHTML.slice(0, 80)), `${where}: inputs without a label`)
    .toEqual([])
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function openTab(name: string) {
  fireEvent.click(screen.getByRole('tab', { name }))
}

function trip(): Group {
  let group = makeGroup(['Alex', 'Sam', 'Jo'])
  group = addExpense(group, 'Alex', 3000)
  group = addPayment(group, 'Sam', 'Alex', 500)
  return { ...group, name: 'Ski Trip' }
}

function openGroup(group: Group) {
  saveData({ version: 1, groups: [group] })
  window.location.hash = '#/group/group'
  render(<App />)
}

describe('accessibility: every control has a name', () => {
  it('on the Groups page, empty and with the new group form', () => {
    render(<App />)
    expectEverythingLabelled('empty Groups page')
    click('Create your first group')
    click('Add another person')
    expectEverythingLabelled('new group form')
  })

  it('on every tab of a group, and in each confirm step', () => {
    openGroup(trip())
    expectEverythingLabelled('Expenses tab')
    click('Delete Test expense')
    expectEverythingLabelled('delete expense confirm')
    click('Cancel')

    for (const tab of ['Balances', 'Settle up', 'Settings']) {
      openTab(tab)
      expectEverythingLabelled(`${tab} tab`)
    }
    click('Rename Alex')
    expectEverythingLabelled('rename member')
    click('Cancel')
    click('Delete group')
    expectEverythingLabelled('delete group confirm')
  })

  it('in the expense form, in every split mode and when editing', () => {
    openGroup(trip())
    click('Add expense')
    expectEverythingLabelled('add expense, equal')
    for (const mode of ['Exact amounts', 'Percentages']) {
      fireEvent.click(screen.getByRole('radio', { name: mode }))
      expectEverythingLabelled(`add expense, ${mode}`)
    }
    click('Cancel')
    click('Edit Test expense')
    expectEverythingLabelled('edit expense')
  })

  it('on the Settings page', () => {
    saveData({ version: 1, groups: [trip()] })
    window.location.hash = '#/settings'
    render(<App />)
    expectEverythingLabelled('Settings page')
    click('Clear all data')
    expectEverythingLabelled('clear all confirm')
  })
})

describe('settled celebration', () => {
  it('celebrates when the last suggested payment is marked as paid', () => {
    openGroup(trip())
    openTab('Settle up')
    expect(screen.queryByTestId('settled-celebration')).not.toBeInTheDocument()

    click(/^Mark as paid: Jo pays Alex/)
    expect(screen.queryByTestId('settled-celebration')).not.toBeInTheDocument()
    click(/^Mark as paid: Sam pays Alex/)

    const celebration = screen.getByTestId('settled-celebration')
    expect(celebration).toHaveTextContent('All settled up!')
  })

  it('doesn’t celebrate a group that was already settled', () => {
    openGroup({ ...makeGroup(['Alex', 'Sam']), name: 'Flat' })
    openTab('Settle up')
    expect(screen.getByText('Everyone is settled up. Nobody owes anything.')).toBeInTheDocument()
    expect(screen.queryByTestId('settled-celebration')).not.toBeInTheDocument()
  })
})

describe('focus never gets lost', () => {
  it('moves to the Settle up heading after a Mark as paid button disappears', () => {
    openGroup(trip())
    openTab('Settle up')
    click(/^Mark as paid: Jo pays Alex/)
    expect(screen.getByRole('heading', { name: 'Settle up' })).toHaveFocus()
  })

  it('returns to Add expense after saving or cancelling the form', () => {
    openGroup(trip())
    click('Add expense')
    click('Cancel')
    expect(screen.getByRole('button', { name: 'Add expense' })).toHaveFocus()

    click('Add expense')
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Snacks' } })
    fireEvent.change(screen.getByLabelText('Amount ($)'), { target: { value: '9' } })
    click('Save expense')
    expect(screen.getByRole('button', { name: 'Add expense' })).toHaveFocus()
  })

  it('returns to Add expense after deleting an expense', () => {
    openGroup(trip())
    click('Delete Test expense')
    click('Yes, delete')
    expect(screen.getByRole('button', { name: 'Add expense' })).toHaveFocus()
  })
})

describe('page title', () => {
  it('names the screen in the browser tab', async () => {
    saveData({ version: 1, groups: [trip()] })
    render(<App />)
    expect(document.title).toBe('Groups · Expense Splitter')

    window.location.hash = '#/group/group'
    await screen.findByRole('heading', { name: 'Ski Trip', level: 1 })
    expect(document.title).toBe('Ski Trip · Expense Splitter')

    window.location.hash = '#/settings'
    await screen.findByRole('heading', { name: 'Settings', level: 1 })
    expect(document.title).toBe('Settings · Expense Splitter')
  })
})
