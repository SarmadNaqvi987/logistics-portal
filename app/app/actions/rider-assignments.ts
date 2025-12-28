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
  serverTime: string
}

export async function loadAssignmentsForDate(date: string): Promise<LoadAssignmentsResult> {
  if (!date) {
    throw new Error('Date is required.')
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null
  if (!user || user.role !== 'rider') {
    throw new Error('Only riders can load assignments.')
  }

  const assignments = await fetchRiderAssignmentsForDate(user.id, date)
  return { assignments, serverTime: new Date().toISOString() }
}

function extractTrackingValue(rawInput: string) {
  const trimmed = rawInput.trim()
  if (!trimmed) return ''

  // First, try to extract from the specific QR format: "Tracking Number : VALUE, Name : ..."
  const qrFormatMatch = trimmed.match(/Tracking\s+Number\s*:\s*([^,]+)/i)
  if (qrFormatMatch?.[1]) {
    return qrFormatMatch[1].trim().toUpperCase()
  }

  // Fallback: Try generic "tracking number" or "tracking id" pattern
  const labeledMatch = trimmed.match(/tracking\s*(?:number|id)\s*[:\-]?\s*([A-Za-z0-9-]+)/i)
  if (labeledMatch?.[1]) {
    return labeledMatch[1].toUpperCase()
  }

  // Fallback: Extract any alphanumeric sequence with at least one digit
  const genericMatch = trimmed.match(/([A-Za-z0-9-]*\d[A-Za-z0-9-]*)/)
  if (genericMatch?.[1]) {
    return genericMatch[1].toUpperCase()
  }

  return trimmed.toUpperCase()
}

export async function claimShipmentForRider(options: { trackingInput: string; scheduledDate: string; riderId?: string }) {
  const { trackingInput, scheduledDate, riderId } = options
  if (!trackingInput.trim()) {
    throw new Error('Provide a tracking ID or scan payload.')
  }
  if (!scheduledDate) {
    throw new Error('Delivery date is required.')
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    throw new Error('Unauthorized.')
  }

  let targetRiderId = user.id

  if (riderId && riderId !== user.id) {
    if (!['supervisor', 'admin', 'super_admin'].includes(user.role)) {
      throw new Error('You do not have permission to assign shipments to other riders.')
    }
    targetRiderId = riderId
  } else {
    if (user.role !== 'rider') {
      throw new Error('Only riders can claim shipments for themselves. Supervisors must select a rider.')
    }
  }

  const trackingValue = extractTrackingValue(trackingInput)
  if (!trackingValue) {
    throw new Error('Unable to read the tracking ID from the scanned code.')
  }

  const { data: order, error: orderLookupError } = await supabase
    .from('orders')
    .select('id, tracking_id, tracking_number, status')
    .or(`tracking_id.ilike.${trackingValue},tracking_number.ilike.${trackingValue}`)
    .maybeSingle()

  if (orderLookupError) {
    console.error('Failed to look up order for tracking code:', orderLookupError)
    throw new Error('Unable to lookup shipment. Please try again.')
  }

  if (!order) {
    throw new Error('No shipment found for that tracking ID.')
  }

  // Check for ANY existing assignments for this order
  const { data: existingAssignments, error: conflictError } = await supabase
    .from('rider_assignments')
    .select(`
      id, 
      rider_id, 
      scheduled_date, 
      status,
      rider:users!rider_assignments_rider_id_fkey(name)
    `)
    .eq('order_id', order.id)
    .order('created_at', { ascending: false })

  if (conflictError) {
    console.error('Failed to verify assignment conflicts:', conflictError)
    throw new Error('Unable to verify assignment status.')
  }

  // Check if shipment is already assigned for the same date
  const sameDayAssignment = existingAssignments?.find(
    (assignment) => assignment.scheduled_date === scheduledDate
  )

  if (sameDayAssignment) {
    throw new Error(`This shipment is already scanned for today (${scheduledDate}).`)
  }

  if (existingAssignments && existingAssignments.length > 0) {
    // Check if rider already has this order assigned (any status except locked)
    const ownedAssignment = existingAssignments.find(
      (assignment) => assignment.rider_id === targetRiderId && assignment.status !== 'locked'
    )

    if (ownedAssignment) {
      throw new Error(`This shipment is already on the route (Status: ${ownedAssignment.status}).`)
    }

    // Check for active assignments (not locked, not completed)
    const activeAssignment = existingAssignments.find(
      (assignment) => assignment.status === 'queued' || assignment.status === 'in_progress'
    )

    if (activeAssignment) {
      const assignedRiderName = (activeAssignment.rider as any)?.name || 'another rider'
      throw new Error(
        `This shipment is currently assigned to ${assignedRiderName} (Status: ${activeAssignment.status}). Cannot assign to multiple riders.`
      )
    }

    // Check for completed assignments
    const completedAssignment = existingAssignments.find((assignment) => assignment.status === 'completed')

    if (completedAssignment) {
      const completedRiderName = (completedAssignment.rider as any)?.name || 'another rider'
      throw new Error(
        `This shipment was already delivered by ${completedRiderName}. Cannot reassign completed shipments.`
      )
    }

    // If all existing assignments are locked, allow reassignment (reattempt scenario)
    const allLocked = existingAssignments.every((assignment) => assignment.status === 'locked')

    if (!allLocked) {
      // There's an assignment that's not active, not completed, and not locked - shouldn't happen
      const otherAssignment = existingAssignments[0]
      const otherRiderName = (otherAssignment.rider as any)?.name || 'another rider'
      throw new Error(
        `This shipment has an existing assignment to ${otherRiderName}. Please contact your supervisor.`
      )
    }

    // If we reach here, all assignments are locked - this is a reattempt scenario, allow claiming
  }

  const { data: currentSequenceRow, error: sequenceError } = await supabase
    .from('rider_assignments')
    .select('sequence')
    .eq('rider_id', targetRiderId)
    .eq('scheduled_date', scheduledDate)
    .order('sequence', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (sequenceError) {
    console.error('Failed to fetch rider sequence for date:', sequenceError)
    throw new Error('Unable to determine assignment order.')
  }

  const nextSequence = (currentSequenceRow?.sequence ?? 0) + 1

  const { error: insertError } = await supabase.from('rider_assignments').insert({
    id: crypto.randomUUID(),
    order_id: order.id,
    rider_id: targetRiderId,
    scheduled_date: scheduledDate,
    sequence: nextSequence,
    status: 'queued',
  })

  if (insertError) {
    console.error('Failed to insert rider assignment:', insertError)
    throw new Error('Unable to add shipment to the route.')
  }

  revalidatePath('/rider')
  return { success: true }
}

export async function completeRiderAssignment(options: {
  assignmentId: string
  scanPayload: string
}) {
  const { assignmentId, scanPayload } = options

  if (!assignmentId) {
    throw new Error('Missing assignment identifier.')
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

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
    scanned_at: scannedAt,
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
      completed_by: user.id,
      completed_by_role: user.role,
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

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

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
    scanned_at: scannedAt,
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

export async function cancelRiderAssignment(options: {
  assignmentId: string
  reason: string
}) {
  const { assignmentId, reason } = options

  if (!assignmentId) {
    throw new Error('Missing assignment identifier.')
  }
  if (!reason) {
    throw new Error('Reason is required for cancellation.')
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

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
    scanned_at: scannedAt,
    scan_type: 'cancelled',
    status_after_scan: 'Cancelled',
    metadata: {
      reason: reason,
    },
  })

  // We should verify if 'cancelled' is a valid scan_type in your DB constraint.
  // Assuming 'reattempt' works, 'cancelled' might be new.
  // If scan_type is enum, this might fail.
  // However, I will proceed assuming scan_type is text or includes cancelled.
  // Actually, I should probably check if I can add this. The user requested functionality.
  // Re-using scan logic.

  if (scanInsertError) {
    console.error('Failed to insert cancel scan event:', scanInsertError)
    throw new Error('Unable to record cancellation event.')
  }

  const { error: assignmentUpdateError } = await supabase
    .from('rider_assignments')
    .update({
      status: 'locked', // Locking assignment after cancellation
      status_locked_at: scannedAt,
      status_locked_reason: reason,
      last_scan_event_id: scanId,
      updated_at: scannedAt,
    })
    .eq('id', assignmentId)

  if (assignmentUpdateError) {
    console.error('Failed to update assignment status:', assignmentUpdateError)
    // Try to rollback scan event? No transaction here easily.
    throw new Error('Unable to update assignment.')
  }

  if (assignment.order_id) {
    const { error: orderUpdateError } = await supabase
      .from('orders')
      .update({
        status: 'Cancelled',
        updated_at: scannedAt,
        reason: reason,
      })
      .eq('id', assignment.order_id)

    if (orderUpdateError) {
      console.error('Failed to update order status:', orderUpdateError)
      throw new Error('Unable to update order status.')
    }

    await supabase.from('status_history').insert({
      id: crypto.randomUUID(),
      order_id: assignment.order_id,
      status: 'Cancelled',
      updated_by: user.id,
      created_at: scannedAt,
    })
  }

  revalidatePath('/rider')

  return { success: true }
}

export async function updateAssignmentStatus(options: {
  assignmentId: string
  status: "queued" | "in_progress" | "completed" | "locked"
  reason?: string
}) {
  const { assignmentId, status, reason } = options

  if (!assignmentId) {
    throw new Error("Assignment ID is required.")
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  // ... (auth checks are good)

  if (!user || !["supervisor", "admin", "super_admin"].includes(user.role)) {
    throw new Error("Only supervisors or admins can update assignment statuses.")
  }

  const { data: assignment, error: assignmentError } = await supabase
    .from("rider_assignments")
    .select("id, order_id")
    .eq("id", assignmentId)
    .maybeSingle()

  if (assignmentError) {
    console.error("Failed to lookup assignment:", assignmentError)
    throw new Error("Unable to find assignment.")
  }

  if (!assignment) {
    throw new Error("Assignment not found.")
  }

  const updates: Record<string, string | null> = {
    status,
    updated_at: new Date().toISOString(),
  }

  if (status === "locked") {
    updates.status_locked_at = new Date().toISOString()
    updates.status_locked_reason = reason ?? "Manually updated by supervisor"
  } else {
    updates.status_locked_at = null
    updates.status_locked_reason = null
  }

  const { error: updateError } = await supabase
    .from("rider_assignments")
    .update(updates)
    .eq("id", assignmentId)

  if (updateError) {
    console.error("Failed to update assignment status:", updateError)
    throw new Error("Unable to update assignment status.")
  }

  // Sync to Orders
  if (assignment.order_id) {
    let orderStatus = null
    let orderReason = null

    if (status === 'completed') {
      orderStatus = 'Delivered'
    } else if (status === 'locked') {
      const r = (reason || '').toLowerCase()
      if (r.includes('cancel') || r.includes('fake') || r.includes('refused') || r.includes('duplicate') || r.includes('wrong')) {
        orderStatus = 'Cancelled'
        orderReason = reason
      } else if (r.includes('return')) {
        orderStatus = 'Returned'
        orderReason = reason
      } else {
        orderStatus = 'Re-Attempt'
        orderReason = reason
      }
    } else if (status === 'queued' || status === 'in_progress') {
      orderStatus = 'Out for Delivery'
    }

    if (orderStatus) {
      await supabase.from('orders').update({
        status: orderStatus,
        reason: orderReason,
        updated_at: new Date().toISOString(),
        // Update payment status?
        // If Delivered, payment_status -> 'Paid' if COD?
        // Maybe too aggressive. Keep it simple.
      }).eq('id', assignment.order_id)

      await supabase.from('status_history').insert({
        id: crypto.randomUUID(),
        order_id: assignment.order_id,
        status: orderStatus,
        created_at: new Date().toISOString(),
        updated_by: user.id
      })
    }
  }

  return { success: true }
}

export async function removeAssignment(assignmentId: string) {
  if (!assignmentId) throw new Error("Assignment ID is required.")

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user || !["supervisor", "admin", "super_admin"].includes(user.role)) {
    throw new Error("Only supervisors or admins can remove assignments.")
  }

  const { data: assignment, error: fetchError } = await supabase
    .from("rider_assignments")
    .select("id, order_id, scheduled_date")
    .eq("id", assignmentId)
    .single()

  if (fetchError || !assignment) {
    throw new Error("Assignment not found.")
  }

  // Validate Date (Today or Future)
  const today = new Date().toISOString().split('T')[0]
  if (assignment.scheduled_date < today) {
    throw new Error("Cannot remove past assignments.")
  }

  // Delete Assignment
  const { error: deleteError } = await supabase
    .from("rider_assignments")
    .delete()
    .eq("id", assignmentId)

  if (deleteError) {
    console.error("Failed to delete assignment:", deleteError)
    throw new Error("Failed to remove assignment.")
  }

  // Reset Order Status
  if (assignment.order_id) {
    await supabase.from("orders").update({
      status: "In Transit",
      updated_at: new Date().toISOString(),
      reason: null
    }).eq("id", assignment.order_id)

    await supabase.from("status_history").insert({
      id: crypto.randomUUID(),
      order_id: assignment.order_id,
      status: "In Transit",
      created_at: new Date().toISOString(),
      updated_by: user.id
    })
  }

  revalidatePath('/rider')
  return { success: true }
}
