import { computeBalances } from './balances.ts'
import { settleUp } from './settle.ts'
import type { AppData, Group, Member } from './types.ts'

// Groups and members: the rules for names and member counts, and pure
// functions that return new AppData. Forms check input with the validate*
// functions before calling the update functions.

export const LIMITS = {
  groupName: 40,
  memberName: 30,
  currency: 5,
  minMembers: 2,
  maxMembers: 20,
} as const

export const DEFAULT_CURRENCY = '$'

type MakeId = () => string
const randomId: MakeId = () => crypto.randomUUID()

// ---- Validation: each returns an error message, or null if it's fine ----

export function validateGroupName(name: string): string | null {
  const trimmed = name.trim()
  if (trimmed.length === 0) return 'Give the group a name.'
  if (trimmed.length > LIMITS.groupName) {
    return `Keep the name to ${LIMITS.groupName} characters or fewer.`
  }
  return null
}

/** `otherNames` are the names it must not match (case doesn't matter). */
export function validateMemberName(name: string, otherNames: string[]): string | null {
  const trimmed = name.trim()
  if (trimmed.length === 0) return 'Enter a name.'
  if (trimmed.length > LIMITS.memberName) {
    return `Keep names to ${LIMITS.memberName} characters or fewer.`
  }
  const key = trimmed.toLocaleLowerCase()
  if (otherNames.some((other) => other.trim().toLocaleLowerCase() === key)) {
    return `There's already someone called ${trimmed} in this group.`
  }
  return null
}

export function validateCurrency(currency: string): string | null {
  const trimmed = currency.trim()
  if (trimmed.length === 0) return 'Enter a currency symbol, like $.'
  if (trimmed.length > LIMITS.currency) {
    return `Keep the symbol to ${LIMITS.currency} characters or fewer.`
  }
  // The symbol is shown right before every amount, so "$1500" would turn
  // $25.00 into "$150025.00". \p{Nd} catches digits in any script.
  if (/\p{Nd}/u.test(trimmed)) return "A currency symbol can't contain numbers."
  return null
}

/** Why a member can't be removed right now, or null if they can be. */
export function removalBlocker(group: Group, memberId: string): string | null {
  const member = group.members.find((m) => m.id === memberId)
  if (!member) return null
  if (group.members.length <= LIMITS.minMembers) {
    return `A group needs at least ${LIMITS.minMembers} people, so ${member.name} can't be removed.`
  }
  if (isInvolved(group, memberId)) {
    return `${member.name} is part of an expense or payment, so they can't be removed.`
  }
  if ((computeBalances(group)[memberId] ?? 0) !== 0) {
    return `${member.name} isn't settled up yet, so they can't be removed.`
  }
  return null
}

/** True if the member paid for, shares in, sent or received anything. */
export function isInvolved(group: Group, memberId: string): boolean {
  const inExpense = group.expenses.some((expense) => {
    if (expense.paidBy === memberId) return true
    const split = expense.split
    switch (split.mode) {
      case 'equal':
        return split.memberIds.includes(memberId)
      case 'exact':
        return memberId in split.shares
      case 'percent':
        return memberId in split.percents
    }
  })
  const inPayment = group.payments.some(
    (payment) => payment.from === memberId || payment.to === memberId,
  )
  return inExpense || inPayment
}

// ---- Summaries for the group cards ----

/** The sum of every expense in the group, in cents. */
export function groupTotal(group: Group): number {
  return group.expenses.reduce((total, expense) => total + expense.amountCents, 0)
}

/** How many suggested payments it would take to settle the group. */
export function paymentsToSettle(group: Group): number {
  const memberOrder = group.members.map((member) => member.id)
  return settleUp(computeBalances(group), memberOrder).length
}

// ---- Updates: each returns new AppData and leaves the old one alone ----

export function createGroup(
  data: AppData,
  input: { name: string; memberNames: string[]; currency?: string },
  makeId: MakeId = randomId,
  now: Date = new Date(),
): { data: AppData; group: Group } {
  const members: Member[] = input.memberNames.map((name) => ({ id: makeId(), name: name.trim() }))
  const group: Group = {
    id: makeId(),
    name: input.name.trim(),
    currency: (input.currency ?? DEFAULT_CURRENCY).trim(),
    members,
    expenses: [],
    payments: [],
    createdAt: now.toISOString(),
  }
  return { data: { ...data, groups: [...data.groups, group] }, group }
}

export function renameGroup(data: AppData, groupId: string, name: string): AppData {
  return updateGroup(data, groupId, (group) => ({ ...group, name: name.trim() }))
}

export function setCurrency(data: AppData, groupId: string, currency: string): AppData {
  return updateGroup(data, groupId, (group) => ({ ...group, currency: currency.trim() }))
}

export function deleteGroup(data: AppData, groupId: string): AppData {
  return { ...data, groups: data.groups.filter((group) => group.id !== groupId) }
}

export function addMember(
  data: AppData,
  groupId: string,
  name: string,
  makeId: MakeId = randomId,
): AppData {
  return updateGroup(data, groupId, (group) =>
    group.members.length >= LIMITS.maxMembers
      ? group
      : { ...group, members: [...group.members, { id: makeId(), name: name.trim() }] },
  )
}

export function renameMember(
  data: AppData,
  groupId: string,
  memberId: string,
  name: string,
): AppData {
  return updateGroup(data, groupId, (group) => ({
    ...group,
    members: group.members.map((member) =>
      member.id === memberId ? { ...member, name: name.trim() } : member,
    ),
  }))
}

/** Removes the member, unless removalBlocker says they can't be. */
export function removeMember(data: AppData, groupId: string, memberId: string): AppData {
  return updateGroup(data, groupId, (group) =>
    removalBlocker(group, memberId) !== null
      ? group
      : { ...group, members: group.members.filter((member) => member.id !== memberId) },
  )
}

function updateGroup(data: AppData, groupId: string, change: (group: Group) => Group): AppData {
  return {
    ...data,
    groups: data.groups.map((group) => (group.id === groupId ? change(group) : group)),
  }
}
