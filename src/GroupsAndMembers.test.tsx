import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import { loadData, saveData, STORAGE_KEY } from './lib/storage.ts'
import { addExpense, makeGroup } from './test/makeGroup.ts'

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

/** Creates a group from the empty state and lands on its page. */
function createSkiTrip() {
  click('Create your first group')
  type('Group name', 'Denver Ski Trip')
  type('Person 1', 'Alex')
  type('Person 2', 'Sam')
  click('Create group')
}

function openSettings() {
  fireEvent.click(screen.getByRole('tab', { name: 'Settings' }))
}

describe('groups', () => {
  it('shows a friendly empty state', () => {
    render(<App />)
    expect(screen.getByText(/No groups yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create your first group' })).toBeInTheDocument()
  })

  it('shows errors next to the fields instead of creating a bad group', () => {
    render(<App />)
    click('Create your first group')
    type('Person 1', 'Alex')
    type('Person 2', 'alex')
    click('Create group')

    expect(screen.getByText('Give the group a name.')).toBeInTheDocument()
    expect(screen.getAllByText("There's already someone called alex in this group.")).toHaveLength(1)
    expect(screen.getByLabelText('Group name')).toHaveAttribute('aria-invalid', 'true')
    expect(loadData().data.groups).toHaveLength(0)
  })

  it('creates a group, opens it, and keeps it after a refresh', () => {
    const { unmount } = render(<App />)
    createSkiTrip()

    expect(screen.getByRole('heading', { level: 1, name: 'Denver Ski Trip' })).toBeInTheDocument()
    expect(window.location.hash).toMatch(/^#\/group\//)
    expect(loadData().data.groups[0]?.members.map((m) => m.name)).toEqual(['Alex', 'Sam'])

    unmount()
    window.location.hash = '#/'
    render(<App />)
    const card = screen.getByRole('link', { name: /Denver Ski Trip/ })
    expect(within(card).getByText('2 members · $0.00 total')).toBeInTheDocument()
    expect(within(card).getByText("You're all settled")).toBeInTheDocument()
  })

  it('lets you add more people while creating a group', () => {
    render(<App />)
    click('Create your first group')
    type('Group name', 'Flat')
    type('Person 1', 'Alex')
    type('Person 2', 'Sam')
    click('Add another person')
    type('Person 3', 'Jo')
    click('Create group')
    expect(loadData().data.groups[0]?.members).toHaveLength(3)
  })

  it('renames the group and changes its currency', () => {
    render(<App />)
    createSkiTrip()
    openSettings()
    type('Group name', 'Aspen Trip')
    type('Currency symbol', '€')
    click('Save changes')

    expect(screen.getByRole('heading', { level: 1, name: 'Aspen Trip' })).toBeInTheDocument()
    expect(screen.getByText('Group total').textContent).toBe('Group total €0.00')
    expect(loadData().data.groups[0]).toMatchObject({ name: 'Aspen Trip', currency: '€' })
  })

  it('won’t save a currency symbol with digits in it', () => {
    render(<App />)
    createSkiTrip()
    openSettings()
    type('Currency symbol', '$1500')

    expect(screen.getByText("A currency symbol can't contain numbers.")).toBeInTheDocument()
    expect(screen.getByLabelText('Currency symbol')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    expect(loadData().data.groups[0]?.currency).toBe('$')
  })

  it('still opens a group saved with a digit in its symbol, so it can be fixed', () => {
    let group = addExpense(makeGroup(['Alex', 'Sam']), 'Alex', 2500)
    group = { ...group, name: 'Fishing Trip', currency: '$1500' }
    saveData({ version: 1, groups: [group] })
    window.location.hash = '#/group/group'
    render(<App />)

    openSettings()
    expect(screen.getByText("A currency symbol can't contain numbers.")).toBeInTheDocument()
    type('Currency symbol', '$')
    click('Save changes')
    expect(screen.getByText('Group total').textContent).toBe('Group total $25.00')
    expect(loadData().data.groups[0]?.currency).toBe('$')
  })

  it('deletes a group only after confirming', () => {
    render(<App />)
    createSkiTrip()
    openSettings()
    click('Delete group')
    click('Cancel')
    expect(loadData().data.groups).toHaveLength(1)

    click('Delete group')
    expect(screen.getByText(/Delete Denver Ski Trip and everything in it/)).toBeInTheDocument()
    click('Yes, delete group')
    expect(screen.getByText(/No groups yet/)).toBeInTheDocument()
    expect(loadData().data.groups).toHaveLength(0)
  })
})

describe('members', () => {
  it('adds, renames and removes a member', () => {
    render(<App />)
    createSkiTrip()
    openSettings()

    type('Add a person', 'Kim')
    click('Add')
    expect(screen.getByText('Kim')).toBeInTheDocument()

    click('Rename Kim')
    type('New name for Kim', 'Kimberly')
    click('Save')
    expect(screen.getByText('Kimberly')).toBeInTheDocument()

    click('Remove Kimberly')
    expect(screen.queryByText('Kimberly')).not.toBeInTheDocument()
    expect(loadData().data.groups[0]?.members.map((m) => m.name)).toEqual(['Alex', 'Sam'])
  })

  it('won’t add a duplicate name', () => {
    render(<App />)
    createSkiTrip()
    openSettings()
    type('Add a person', ' SAM ')
    click('Add')
    expect(screen.getByText("There's already someone called SAM in this group.")).toBeInTheDocument()
    expect(loadData().data.groups[0]?.members).toHaveLength(2)
  })

  it('explains why a member can’t be removed when only 2 are left', () => {
    render(<App />)
    createSkiTrip()
    openSettings()
    click('Remove Sam')
    expect(screen.getByText("A group needs at least 2 people, so Sam can't be removed.")).toBeInTheDocument()
    expect(screen.getByText('Sam')).toBeInTheDocument()

    // Once a third person joins, the reason no longer applies and goes away.
    type('Add a person', 'Jo')
    click('Add')
    expect(screen.queryByText(/so Sam can't be removed/)).not.toBeInTheDocument()
  })

  it('explains why someone in an expense can’t be removed', () => {
    const group = addExpense(makeGroup(['Alex', 'Sam', 'Jo']), 'Alex', 3000)
    saveData({ version: 1, groups: [group] })
    window.location.hash = '#/group/group'
    render(<App />)
    openSettings()

    click('Remove Jo')
    expect(
      screen.getByText("Jo is part of an expense or payment, so they can't be removed."),
    ).toBeInTheDocument()
    expect(loadData().data.groups[0]?.members).toHaveLength(3)
  })
})

describe('saved data notice', () => {
  it('starts fresh with a small notice when saved data is broken', () => {
    localStorage.setItem(STORAGE_KEY, '{ not json')
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent("couldn't be read")
    expect(screen.getByText(/No groups yet/)).toBeInTheDocument()
    click('Dismiss')
    expect(screen.queryByText(/couldn't be read/)).not.toBeInTheDocument()
  })

  it('doesn’t overwrite broken data until something changes', () => {
    localStorage.setItem(STORAGE_KEY, '{ not json')
    render(<App />)
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{ not json')
  })
})
