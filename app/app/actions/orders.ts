'use server'

import { revalidatePath } from 'next/cache'

import { Order, OrderItem, OrderStatus, PaymentStatus, ShipperAdvice } from '@/types'
import {
  isCancelledStatus,
  isDeliveredStatus,
  isOnRouteStatus,
  isReturnToShipperStatus,
  isUndeliveredStatus,
  isValidOrderStatus,
  isValidPaymentStatus,
  normalizeOrderStatus,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from '@/lib/order-display'
import { canAccessCompanyId, getAuthorizedCompanyIds } from '@/lib/company-access'
import { canEditOrderComments, canEditOrderDetails, canUpdateOrderStatus, canUpdatePaymentStatus } from '@/lib/order-permissions'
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

  const updates: {
    status: OrderStatus
    reason?: string | null
  } = {
    status,
  }

  // Cancellation still writes its reason. Other status changes leave
  // an existing comment in orders.reason untouched.
  if (isCancelledStatus(status) && reason?.trim()) {
    updates.reason = reason.trim()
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

type OrderEditPayload = {
  consignee_name: string
  consignee_address: string
  consignee_phone: string
  consignee_city: string
  total_weight: number
  cod_amount: number
  status: string
  payment_status: string
  tracking_id: string
  items: Array<Pick<OrderItem, "id" | "product_description" | "quantity" | "weight">>
}

async function requireOrderEditor(orderId: string) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('You must be signed in to edit orders')
  }

  if (!canEditOrderDetails(user.role)) {
    throw new Error('You do not have permission to edit order details')
  }

  const existingOrder = await assertCanAccessOrder(supabase, user, orderId)
  return { user, supabase, existingOrder }
}

export async function updateOrderDetails(orderId: string, payload: OrderEditPayload) {
  const { user, supabase, existingOrder } = await requireOrderEditor(orderId)

  if (user.role !== 'admin' && user.role !== 'super_admin') {
    throw new Error('Only Admin can update order details directly')
  }

  if (!isValidOrderStatus(payload.status)) {
    throw new Error(`Invalid order status "${payload.status}". Allowed: ${ORDER_STATUS_OPTIONS.join(', ')}`)
  }

  if (!isValidPaymentStatus(payload.payment_status)) {
    throw new Error(`Invalid payment status "${payload.payment_status}". Allowed: ${PAYMENT_STATUS_OPTIONS.join(', ')}`)
  }

  if (payload.items.length === 0) {
    throw new Error('Order must have at least one item.')
  }

  let updateQuery = supabase
    .from('orders')
    .update({
      consignee_name: payload.consignee_name,
      consignee_address: payload.consignee_address,
      consignee_phone: payload.consignee_phone,
      consignee_city: payload.consignee_city,
      total_weight: payload.total_weight,
      cod_amount: payload.cod_amount,
      status: payload.status,
      payment_status: payload.payment_status,
      tracking_id: payload.tracking_id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId)

  updateQuery = applyOrderCompanyScope(updateQuery, existingOrder.company_id)

  const { data: updatedOrder, error } = await updateQuery.select('id').maybeSingle()
  if (error) throw error
  if (!updatedOrder) {
    throw new Error('Order details were not saved. No matching order was updated.')
  }

  let deleteQuery = supabase.from('order_items').delete().eq('order_id', orderId)
  if (existingOrder.company_id) {
    deleteQuery = deleteQuery.eq('company_id', existingOrder.company_id)
  }
  const { error: deleteError } = await deleteQuery
  if (deleteError) throw deleteError

  const { error: insertError } = await supabase.from('order_items').insert(
    payload.items.map((item) => ({
      id: item.id.startsWith('temp-') ? crypto.randomUUID() : item.id,
      order_id: orderId,
      product_description: item.product_description,
      quantity: item.quantity,
      weight: item.weight,
      created_at: new Date().toISOString(),
      company_id: existingOrder.company_id,
    }))
  )
  if (insertError) throw insertError

  if (payload.status !== normalizeOrderStatus(existingOrder.status)) {
    const { error: historyError } = await supabase.from('status_history').insert({
      id: crypto.randomUUID(),
      order_id: orderId,
      status: payload.status,
      updated_by: user.id,
      created_at: new Date().toISOString(),
      company_id: existingOrder.company_id,
    })
    if (historyError) throw historyError
  }

  revalidatePath(`/orders/${orderId}`)
  revalidatePath('/orders')
}

export async function submitOrderChangeRequest(
  orderId: string,
  payload: OrderEditPayload,
  originalOrder: Order,
  originalItems: OrderItem[]
) {
  const { user, supabase, existingOrder } = await requireOrderEditor(orderId)

  if (user.role === 'admin' || user.role === 'super_admin') {
    throw new Error('Admin updates order details directly.')
  }

  const companyId = existingOrder.company_id ?? user.company_id ?? null
  const newOrder = {
    ...originalOrder,
    consignee_name: payload.consignee_name,
    consignee_address: payload.consignee_address,
    consignee_phone: payload.consignee_phone,
    consignee_city: payload.consignee_city,
    total_weight: payload.total_weight,
    cod_amount: payload.cod_amount,
    status: payload.status,
    payment_status: payload.payment_status,
    tracking_id: payload.tracking_id,
  }

  const { data: pendingChange, error: pendingError } = await supabase
    .from('pending_order_changes')
    .insert({
      order_id: orderId,
      original_data: { ...originalOrder, items: originalItems },
      new_data: newOrder,
      requested_by: user.id,
      status: 'Pending',
      company_id: companyId,
    })
    .select('id')
    .single()

  if (pendingError) throw pendingError

  const itemChanges = []

  for (const newItem of payload.items) {
    const originalItem = originalItems.find((item) => item.id === newItem.id)
    if (!originalItem) {
      itemChanges.push({
        pending_order_change_id: pendingChange.id,
        action: 'add',
        new_data: newItem,
        company_id: companyId,
      })
    } else if (
      originalItem.product_description !== newItem.product_description ||
      originalItem.quantity !== newItem.quantity ||
      originalItem.weight !== newItem.weight
    ) {
      itemChanges.push({
        pending_order_change_id: pendingChange.id,
        order_item_id: originalItem.id,
        action: 'update',
        original_data: originalItem,
        new_data: newItem,
        company_id: companyId,
      })
    }
  }

  for (const originalItem of originalItems) {
    const stillExists = payload.items.some((item) => item.id === originalItem.id)
    if (!stillExists) {
      itemChanges.push({
        pending_order_change_id: pendingChange.id,
        order_item_id: originalItem.id,
        action: 'delete',
        original_data: originalItem,
        company_id: companyId,
      })
    }
  }

  if (itemChanges.length > 0) {
    const { error: itemChangesError } = await supabase.from('pending_order_item_changes').insert(itemChanges)
    if (itemChangesError) throw itemChangesError
  }

  revalidatePath(`/orders/${orderId}`)
}

const SHIPPER_ADVICE_OPTIONS: readonly ShipperAdvice[] = [
  "Reattempt",
  "Fake Reason",
  "Return Accepted",
  "Reattempt with change address",
]

export async function addShipperAdvice(orderId: string, advice: ShipperAdvice) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('You must be signed in to update order details')
  }

  if (!canEditOrderDetails(user.role)) {
    throw new Error('You do not have permission to edit order details')
  }

  if (!SHIPPER_ADVICE_OPTIONS.includes(advice)) {
    throw new Error('Invalid shipper advice.')
  }

  const existingOrder = await assertCanAccessOrder(supabase, user, orderId)

  const { error } = await supabase.from('shipper_advice_history').insert({
    id: crypto.randomUUID(),
    order_id: orderId,
    advice,
    updated_by: user.id,
    created_at: new Date().toISOString(),
    company_id: existingOrder.company_id ?? user.company_id ?? null,
  })

  if (error) throw error

  revalidatePath(`/orders/${orderId}`)
}

export async function updateOrderComments(orderId: string, comments: string) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('You must be signed in to update received by')
  }

  if (!canEditOrderComments(user.role)) {
    throw new Error('You do not have permission to update received by')
  }

  const existingOrder = await assertCanAccessOrder(supabase, user, orderId)
  const nextComments = comments.trim() || null

  let updateQuery = supabase
    .from('orders')
    .update({
      reason: nextComments,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId)

  updateQuery = applyOrderCompanyScope(updateQuery, existingOrder.company_id)

  const { data: updatedOrder, error } = await updateQuery.select('id, reason').maybeSingle()
  if (error) throw error

  if (!updatedOrder) {
    throw new Error('Received by was not saved. No matching order was updated.')
  }

  if ((updatedOrder.reason ?? null) !== nextComments) {
    throw new Error('Received by was not saved.')
  }

  revalidatePath('/orders')
  revalidatePath(`/orders/${orderId}`)
  revalidatePath('/data-summary')
}
