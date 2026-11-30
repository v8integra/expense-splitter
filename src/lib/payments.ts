import type { AppData, Payment } from './types.ts'

export type PaymentInput = Omit<Payment, 'id'>

/** Records a payment, like "Sam paid Alex $42.50", so balances update. */
export function recordPayment(
  data: AppData,
  groupId: string,
  input: PaymentInput,
  makeId: () => string = () => crypto.randomUUID(),
): AppData {
  const payment: Payment = { ...input, id: makeId() }
  return changePayments(data, groupId, (payments) => [...payments, payment])
}

export function deletePayment(data: AppData, groupId: string, paymentId: string): AppData {
  return changePayments(data, groupId, (payments) =>
    payments.filter((payment) => payment.id !== paymentId),
  )
}

function changePayments(
  data: AppData,
  groupId: string,
  change: (payments: Payment[]) => Payment[],
): AppData {
  return {
    ...data,
    groups: data.groups.map((group) =>
      group.id === groupId ? { ...group, payments: change(group.payments) } : group,
    ),
  }
}
