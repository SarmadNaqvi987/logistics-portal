'use server'

import { revalidatePath } from 'next/cache'

import { OrderStatus, PaymentStatus } from '@/types'
import { supabase } from '@/lib/supabase'

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  pagePath: string,
  reason?: string
) {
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

  const { error } = await supabase.from('orders').update(updates).eq('id', orderId)
  if (error) throw error

  await supabase.from('status_history').insert({
    id: crypto.randomUUID(),
    order_id: orderId,
    status,
    created_at: new Date().toISOString(),
  })

  revalidatePath(pagePath) // this could be: `/orders`, `/invoices/[id]`, etc.
}

export async function updatePaymentStatus(
  orderId: string,
  status: PaymentStatus,
  pagePath: string
) {
  const { error } = await supabase
    .from('orders')
    .update({ payment_status: status })
    .eq('id', orderId)

  if (error) throw error

  revalidatePath(pagePath)
}
