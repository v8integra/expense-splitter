import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import { todayString } from './lib/dates.ts'
import { loadData, saveData } from './lib/storage.ts'
import type { Group } from './lib/types.ts'
import { addExpense, addPayment, makeGroup } from './test/makeGroup.ts'

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function openTab(name: 'Expenses' | 'Balances' | 'Settle up' | 'Settings') {
  fireEvent.click(screen.getByRole('tab', { name }))
}

function openTrip(group: Group) {
  saveData({ version: 1, groups: [{ ...group, name: 'Ski Trip' }] })
  window.location.hash = '#/group/group'
  render(<App />)
}

function rows(listName: string) {
  return within(screen.getByRole('list', { name: listName }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

/** Alex paid $30 for three; Sam paid $12 for Sam and Jo. */
function trip(): Group {
  let group = makeGroup(['Alex', 'Sam', 'Jo'])
  group = addExpense(group, 'Alex', 3000)
  group = addExpense(group, 'Sam', 1200, { mode: 'equal', memberIds: ['Sam', 'Jo'] })
  return group
}

describe('balances tab', () => {
  it('shows each person getting back, owing, or settled, in words', () => {
    // Alex: +30 − 10 = +20. Sam: +12 − 10 − 6 = −4. Jo: −10 − 6 = −16.
    openTrip(trip())
    openTab('Balances')
    expect(rows('Balances')).toEqual([
      'Alexgets back $20.00',
      'Samowes $4.00',
      'Joowes $16.00',
    ])
  })

  it('says Settled for someone at 0', () => {
    let group = makeGroup(['Alex', 'Sam', 'Jo'])
    group = addExpense(group, 'Alex', 1000, { mode: 'equal', memberIds: ['Alex', 'Sam'] })
    openTrip(group)
    openTab('Balances')
    expect(rows('Balances')).toEqual(['Alexgets back $5.00', 'Samowes $5.00', 'JoSettled'])
  })
})

describe('settle up tab', () => {
  it('suggests the fewest payments', () => {
    openTrip(trip())
    openTab('Settle up')
    expect(rows('Suggested payments')).toEqual([
      'Jo pays Alex $16.00Mark as paid',
      'Sam pays Alex $4.00Mark as paid',
    ])
  })

  it('records a payment dated today when one is marked as paid', () => {
    openTrip(trip())
    openTab('Settle up')
    click('Mark as paid: Jo pays Alex $16.00')

    expect(screen.getByRole('status')).toHaveTextContent('Recorded: Jo paid Alex $16.00.')
    expect(rows('Suggested payments')).toEqual(['Sam pays Alex $4.00Mark as paid'])
    expect(loadData().data.groups[0]?.payments).toMatchObject([
      { from: 'Jo', to: 'Alex', amountCents: 1600, date: todayString() },
    ])

    openTab('Balances')
    expect(rows('Balances')).toEqual(['Alexgets back $4.00', 'Samowes $4.00', 'JoSettled'])
  })

  it('brings everyone to $0.00 once every suggestion is paid', async () => {
    openTrip(trip())
    openTab('Settle up')
    click('Mark as paid: Jo pays Alex $16.00')
    click('Mark as paid: Sam pays Alex $4.00')

    expect(screen.getByText('Everyone is settled up. Nobody owes anything.')).toBeInTheDocument()
    openTab('Balances')
    expect(rows('Balances')).toEqual(['AlexSettled', 'SamSettled', 'JoSettled'])

    openTab('Expenses')
    expect(rows('Expenses and payments').filter((row) => row?.includes('Payment'))).toHaveLength(2)

    window.location.hash = '#/'
    expect(await screen.findByText("You're all settled")).toBeInTheDocument()
  })

  it('says everyone is settled when nobody owes anything', () => {
    openTrip(makeGroup(['Alex', 'Sam']))
    openTab('Settle up')
    expect(screen.getByText('Everyone is settled up. Nobody owes anything.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Suggested payments' })).not.toBeInTheDocument()
  })
})

describe('deleting a payment', () => {
  it('asks first, then puts the balances back', () => {
    openTrip(addPayment(trip(), 'Jo', 'Alex', 1600))
    click('Delete payment: Jo paid Alex $16.00')
    expect(screen.getByText(/Balances will go back to before it was paid/)).toBeInTheDocument()
    click('Yes, delete')

    expect(loadData().data.groups[0]?.payments).toEqual([])
    openTab('Balances')
    expect(rows('Balances')).toEqual([
      'Alexgets back $20.00',
      'Samowes $4.00',
      'Joowes $16.00',
    ])
  })
})
