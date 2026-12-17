'use server'

import { revalidatePath } from 'next/cache'

import { OrderStatus, PaymentStatus } from '@/types'
import {
  isCancelledStatus,
  isDeliveredStatus,
  isOnRouteStatus,
  isReturnToShipperStatus,
  isUndeliveredStatus,
  isValidOrderStatus,
  isValidPaymentStatus,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from '@/lib/order-display'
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

  // Only the current statuses may be written (legacy values are read-only)
  if (!isValidOrderStatus(status)) {
    throw new Error(`Invalid order status "${status}". Allowed: ${ORDER_STATUS_OPTIONS.join(', ')}`)
  }

  const updates: {
    status: OrderStatus
    reason?: string | null
  } = {
    status,
  }

  if (isCancelledStatus(status)) {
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

    // Comparisons accept legacy and current values. Picked, Arrived,
    // Arrived at Destination and Return In-transit are tracking-only.
    if (isDeliveredStatus(status)) {
      assignStatus = 'completed'
    } else if (isCancelledStatus(status)) {
      assignStatus = 'locked'
      assignReason = reason || 'Cancelled via Order'
    } else if (isUndeliveredStatus(status)) {
      assignStatus = 'locked'
      // Keeps "Re Attempt" in the text: lock reasons are classified by
      // keyword (reattempt vs cancel/return) in cash collections and SQL.
      assignReason = reason || 'Undelivered (Re Attempt) via Order'
    } else if (isReturnToShipperStatus(status)) {
      assignStatus = 'locked'
      assignReason = reason || 'Return To Shipper via Order'
    } else if (isOnRouteStatus(status)) {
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

  // Only Received / Not Received may be written
  if (!isValidPaymentStatus(status)) {
    throw new Error(`Invalid payment status "${status}". Allowed: ${PAYMENT_STATUS_OPTIONS.join(', ')}`)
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
