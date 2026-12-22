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
import { canAccessCompanyId, getAuthorizedCompanyIds } from '@/lib/company-access'
import { canUpdateOrderStatus, canUpdatePaymentStatus } from '@/lib/order-permissions'
import { getServerUser } from '@/lib/server-auth'

export type OrderStatusUpdateResult = {
  statusSaved: true
  historySaved: boolean
  warning?: string
}

async function assertCanAccessOrder(
  supabase: Awaited<ReturnType<typeof getServerUser>>['supabase'],
  user: NonNullable<Awaited<ReturnType<typeof getServerUser>>['user']>,
  orderId: string
) {
  const { data: order, error } = await supabase
    .from('orders')
    .select('id, company_id, status')
    .eq('id', orderId)
    .maybeSingle()

  if (error) throw error
  if (!order) {
    throw new Error('Order was not found.')
  }

  const authorizedCompanyIds = await getAuthorizedCompanyIds(supabase, user)
  if (!canAccessCompanyId(authorizedCompanyIds, order.company_id)) {
    throw new Error('You do not have access to this order.')
  }

  return order
}

function applyOrderCompanyScope<T extends { eq: (column: string, value: string) => T }>(
  query: T,
  companyId: string | null
) {
  if (companyId) {
    return query.eq('company_id', companyId)
  }
  return query
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  pagePath: string,
  reason?: string
): Promise<OrderStatusUpdateResult> {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('You must be signed in to update orders')
  }

  if (!canUpdateOrderStatus(user.role)) {
    throw new Error('You do not have permission to update order status')
  }

  // Only the current statuses may be written (legacy values are read-only)
  if (!isValidOrderStatus(status)) {
    throw new Error(`Invalid order status "${status}". Allowed: ${ORDER_STATUS_OPTIONS.join(', ')}`)
  }

  const existingOrder = await assertCanAccessOrder(supabase, user, orderId)

  // Viewer may change only orders.status. Other roles keep the existing
  // status + reason payload used for cancellations.
  const updates: {
    status: OrderStatus
    reason?: string | null
  } = {
    status,
  }

  if (user.role !== 'viewer') {
    if (isCancelledStatus(status)) {
      updates.reason = reason ?? null
    } else {
      updates.reason = null
    }
  }

  let updateQuery = supabase.from('orders').update(updates).eq('id', orderId)
  updateQuery = applyOrderCompanyScope(updateQuery, existingOrder.company_id)

  // PostgREST returns success with 0 rows when the UPDATE matches nothing.
  const { data: updatedOrder, error } = await updateQuery.select('id, status, company_id').maybeSingle()
  if (error) throw error

  if (!updatedOrder) {
    throw new Error('Order status was not saved. No matching order was updated.')
  }

  if (updatedOrder.status !== status) {
    throw new Error('Order status was not saved.')
  }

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

  const { error: historyError } = await supabase.from('status_history').insert({
    id: crypto.randomUUID(),
    order_id: orderId,
    status,
    created_at: new Date().toISOString(),
    updated_by: user.id,
    company_id: updatedOrder.company_id ?? user.company_id ?? null,
  })

  revalidatePath(pagePath) // this could be: `/orders`, `/invoices/[id]`, etc.
  revalidatePath('/orders')
  revalidatePath(`/orders/${orderId}`)

  if (historyError) {
    return {
      statusSaved: true,
      historySaved: false,
      warning: 'Order status was saved, but status history could not be recorded.',
    }
  }

  return { statusSaved: true, historySaved: true }
}

export async function updatePaymentStatus(
  orderId: string,
  status: PaymentStatus,
  pagePath: string,
  details?: {
    invoiceNumber?: string | null
    paymentId?: string | null
  }
) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('You must be signed in to update payments')
  }

  if (!canUpdatePaymentStatus(user.role)) {
    throw new Error('You do not have permission to update payment status')
  }

  // Only Received / Not Received may be written
  if (!isValidPaymentStatus(status)) {
    throw new Error(`Invalid payment status "${status}". Allowed: ${PAYMENT_STATUS_OPTIONS.join(', ')}`)
  }

  const existingOrder = await assertCanAccessOrder(supabase, user, orderId)

  const updates: {
    payment_status: PaymentStatus
    invoice_number?: string | null
    payment_id?: string | null
  } = {
    payment_status: status,
  }

  if (details) {
    updates.invoice_number = details.invoiceNumber || null
    updates.payment_id = details.paymentId || null
  }

  let updateQuery = supabase
    .from('orders')
    .update(updates)
    .eq('id', orderId)

  updateQuery = applyOrderCompanyScope(updateQuery, existingOrder.company_id)

  const { data: updatedOrder, error } = await updateQuery.select('id, payment_status').maybeSingle()

  if (error) throw error

  if (!updatedOrder) {
    throw new Error('Payment status was not saved. No matching order was updated.')
  }

  if (updatedOrder.payment_status !== status) {
    throw new Error('Payment status was not saved.')
  }

  revalidatePath(pagePath)
  revalidatePath(`/orders/${orderId}`)
}
