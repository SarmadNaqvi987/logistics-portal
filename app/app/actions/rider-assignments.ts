'use server'

import { revalidatePath } from 'next/cache'

import { getServerUser } from '@/lib/server-auth'
import {
  fetchRiderAssignmentsForDate,
  fetchSingleRiderAssignment,
} from '@/lib/riders-server'
import type { RiderAssignmentWithOrder } from '@/types'

type LoadAssignmentsResult = {
  assignments: RiderAssignmentWithOrder[]
}

export async function loadAssignmentsForDate(date: string): Promise<LoadAssignmentsResult> {
  if (!date) {
    throw new Error('Date is required.')
  }

  const { user } = await getServerUser()
  if (!user || user.role !== 'rider') {
    throw new Error('Only riders can load assignments.')
  }

  const assignments = await fetchRiderAssignmentsForDate(user.id, date)
  return { assignments }
}

export async function completeRiderAssignment(options: {
  assignmentId: string
  scanPayload: string
}) {
  const { assignmentId, scanPayload } = options

  if (!assignmentId) {
    throw new Error('Missing assignment identifier.')
  }

  const { user, supabase } = await getServerUser()

  if (!user || user.role !== 'rider') {
    throw new Error('Only riders can complete assignments.')
  }

  const assignment = await fetchSingleRiderAssignment(user.id, assignmentId)

  if (!assignment || assignment.rider_id !== user.id) {
    throw new Error('Assignment not found.')
  }

  if (assignment.status_locked_at) {
    throw new Error('This assignment is locked and cannot be updated.')
  }

  if (assignment.status === 'completed') {
    throw new Error('Assignment already completed.')
  }

  const expectedTracking =
    assignment.order?.tracking_id ?? assignment.order?.tracking_number ?? ''

  if (expectedTracking && scanPayload) {
    const normalized = scanPayload.trim()
    if (!normalized.toUpperCase().includes(expectedTracking.toUpperCase())) {
      throw new Error('Scanned code does not match the expected tracking ID.')
    }
  } else if (expectedTracking && !scanPayload) {
    throw new Error('Provide the scanned code for this shipment.')
  }

  const { data: existingEvents, error: eventsError } = await supabase
    .from('rider_scan_events')
    .select('id, scan_type')
    .eq('assignment_id', assignmentId)

  if (eventsError) {
    console.error('Failed to check existing scan events:', eventsError)
    throw new Error('Unable to verify scan history.')
  }

  if ((existingEvents ?? []).some((event) => event.scan_type === 'complete')) {
    throw new Error('This assignment was already scanned.')
  }

  const scannedAt = new Date().toISOString()
  const scanId = crypto.randomUUID()

  const { error: scanInsertError } = await supabase.from('rider_scan_events').insert({
    id: scanId,
    assignment_id: assignmentId,
    rider_id: user.id,
    order_id: assignment.order_id,
    scanned_at,
    scan_type: 'complete',
    status_after_scan: 'Delivered',
    metadata: {
      raw: scanPayload,
    },
  })

  if (scanInsertError) {
    console.error('Failed to insert scan event:', scanInsertError)
    throw new Error('Unable to record scan event.')
  }

  const { error: assignmentUpdateError } = await supabase
    .from('rider_assignments')
    .update({
      status: 'completed',
      last_scan_event_id: scanId,
      updated_at: scannedAt,
    })
    .eq('id', assignmentId)

  if (assignmentUpdateError) {
    console.error('Failed to update assignment:', assignmentUpdateError)
    throw new Error('Unable to update assignment status.')
  }

  if (assignment.order_id) {
    const { error: orderUpdateError } = await supabase
      .from('orders')
      .update({
        status: 'Delivered',
        updated_at: scannedAt,
      })
      .eq('id', assignment.order_id)

    if (orderUpdateError) {
      console.error('Failed to update order status:', orderUpdateError)
      throw new Error('Unable to update order status.')
    }
  }

  if (assignment.order_id) {
    await supabase.from('status_history').insert({
      id: crypto.randomUUID(),
      order_id: assignment.order_id,
      status: 'Delivered',
      updated_by: user.id,
      created_at: scannedAt,
    })
  }

  revalidatePath('/rider')

  return { success: true }
}

export async function flagAssignmentForReattempt(options: {
  assignmentId: string
  reason?: string
}) {
  const { assignmentId, reason } = options

  if (!assignmentId) {
    throw new Error('Missing assignment identifier.')
  }

  const { user, supabase } = await getServerUser()

  if (!user || user.role !== 'rider') {
    throw new Error('Only riders can update assignments.')
  }

  const assignment = await fetchSingleRiderAssignment(user.id, assignmentId)

  if (!assignment || assignment.rider_id !== user.id) {
    throw new Error('Assignment not found.')
  }

  if (assignment.status_locked_at) {
    throw new Error('This assignment is locked and cannot be updated.')
  }

  const scannedAt = new Date().toISOString()
  const scanId = crypto.randomUUID()

  const { error: scanInsertError } = await supabase.from('rider_scan_events').insert({
    id: scanId,
    assignment_id: assignmentId,
    rider_id: user.id,
    order_id: assignment.order_id,
    scanned_at,
    scan_type: 'reattempt',
    status_after_scan: 'Re Attempt',
    metadata: {
      reason: reason ?? null,
    },
  })

  if (scanInsertError) {
    console.error('Failed to insert reattempt scan event:', scanInsertError)
    throw new Error('Unable to record reattempt event.')
  }

  const { error: assignmentUpdateError } = await supabase
    .from('rider_assignments')
    .update({
      status: 'locked',
      status_locked_at: scannedAt,
      status_locked_reason: reason ?? 'Marked for reattempt',
      last_scan_event_id: scanId,
      updated_at: scannedAt,
    })
    .eq('id', assignmentId)

  if (assignmentUpdateError) {
    console.error('Failed to update assignment status:', assignmentUpdateError)
    throw new Error('Unable to update assignment.')
  }

  if (assignment.order_id) {
    const { error: orderUpdateError } = await supabase
      .from('orders')
      .update({
        status: 'Re Attempt',
        updated_at: scannedAt,
        reason: reason ?? null,
      })
      .eq('id', assignment.order_id)

    if (orderUpdateError) {
      console.error('Failed to update order status:', orderUpdateError)
      throw new Error('Unable to update order status.')
    }
  }

  if (assignment.order_id) {
    await supabase.from('status_history').insert({
      id: crypto.randomUUID(),
      order_id: assignment.order_id,
      status: 'Re Attempt',
      updated_by: user.id,
      created_at: scannedAt,
    })
  }

  revalidatePath('/rider')

  return { success: true }
}
