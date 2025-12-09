'use server'

import { revalidatePath } from 'next/cache'

import { OrderStatus, PaymentStatus } from '@/types'
import { getServerUser } from '@/lib/server-auth'

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  pagePath: string,
  reason?: string
) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('You must be signed in to update orders')
  }

  const updates: {
    status: OrderStatus
    reason?: string | null
  } = {
    status,
  }

  if (status === 'Cancelled') {
    updates.reason = reason ?? null
  } else {
    updates.reason = null
  }

  let updateQuery = supabase.from('orders').update(updates).eq('id', orderId)

  if (user.role !== 'super_admin' && user.company_id) {
    updateQuery = updateQuery.eq('company_id', user.company_id)
  }

  const { error } = await updateQuery
  if (error) throw error

  await supabase.from('status_history').insert({
    id: crypto.randomUUID(),
    order_id: orderId,
    status,
    created_at: new Date().toISOString(),
    updated_by: user.id,
    company_id: user.company_id ?? null,
  })

  revalidatePath(pagePath) // this could be: `/orders`, `/invoices/[id]`, etc.
}

export async function updatePaymentStatus(
  orderId: string,
  status: PaymentStatus,
  pagePath: string
) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('You must be signed in to update payments')
  }

  let updateQuery = supabase
    .from('orders')
    .update({ payment_status: status })
    .eq('id', orderId)

  if (user.role !== 'super_admin' && user.company_id) {
    updateQuery = updateQuery.eq('company_id', user.company_id)
  }

  const { error } = await updateQuery

  if (error) throw error

  revalidatePath(pagePath)
}
