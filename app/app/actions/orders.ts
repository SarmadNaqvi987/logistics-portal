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

  // Sync to Rider Assignments
  const { data: assignments } = await supabase
    .from('rider_assignments')
    .select('id, status')
    .eq('order_id', orderId)
    .order('scheduled_date', { ascending: false })
    .limit(1)

  if (assignments && assignments.length > 0) {
    const assignment = assignments[0]
    let assignStatus = null
    let assignReason = null

    if (status === 'Delivered') {
      assignStatus = 'completed'
    } else if (status === 'Cancelled') {
      assignStatus = 'locked'
      assignReason = reason || 'Cancelled via Order'
    } else if (status === 'Re-Attempt') {
      assignStatus = 'locked'
      assignReason = reason || 'Re-Attempt via Order'
    } else if (status === 'Returned') {
      assignStatus = 'locked'
      assignReason = reason || 'Returned via Order'
    } else if (status === 'Out for Delivery') {
      assignStatus = 'queued'
    }

    if (assignStatus) {
      const assignUpdates: any = {
        status: assignStatus,
        updated_at: new Date().toISOString()
      }

      if (assignStatus === 'locked') {
        assignUpdates.status_locked_at = new Date().toISOString()
        assignUpdates.status_locked_reason = assignReason
      } else {
        // Reset lock if moving out of locked
        assignUpdates.status_locked_at = null
        assignUpdates.status_locked_reason = null
      }

      await supabase.from('rider_assignments')
        .update(assignUpdates)
        .eq('id', assignment.id)
    }
  }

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
