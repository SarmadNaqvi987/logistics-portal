'use server'

import { getServerUser } from '@/lib/server-auth'
import type { RiderManifestRecord } from '@/types'

const PRINTER_ALLOWED_ROLES = new Set(['printer', 'supervisor', 'admin', 'super_admin'])

type ManifestParams = {
  riderId: string
  scheduledDate: string
}

type ManifestResponse = {
  riderName: string
  scheduledDate: string
  assignments: RiderManifestRecord[]
}

export async function getRiderManifest({ riderId, scheduledDate }: ManifestParams): Promise<ManifestResponse> {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user || !PRINTER_ALLOWED_ROLES.has(user.role)) {
    throw new Error('You are not authorized to view rider manifests.')
  }

  if (!riderId || !scheduledDate) {
    throw new Error('Select a rider and date before generating the manifest.')
  }

  const { data, error } = await supabase
    .from('rider_assignments')
    .select(
      `
        id,
        sequence,
        status,
        scheduled_date,
        order:orders!rider_assignments_order_id_fkey(
          id,
          tracking_id,
          tracking_number,
          consignee_name,
          consignee_address,
          consignee_phone,
          cod_amount,
          invoice_number
        ),
        rider:users!rider_assignments_rider_id_fkey(
          id,
          name
        )
      `,
    )
    .eq('rider_id', riderId)
    .eq('scheduled_date', scheduledDate)
    .in('status', ['queued', 'in_progress', 'completed', 'locked'])
    .order('sequence', { ascending: true })

  if (error) {
    console.error('Failed to fetch rider manifest:', error)
    throw new Error('Unable to load rider assignments for the selected day.')
  }

  const assignments: RiderManifestRecord[] =
    data
      ?.filter((row) => row.order)
      .map((row) => ({
        assignment_id: row.id,
        rider_id: riderId,
        rider_name: row.rider?.name ?? 'Rider',
        scheduled_date: row.scheduled_date,
        sequence: row.sequence ?? 0,
        order_id: row.order?.id ?? '',
        tracking_id: row.order?.tracking_id ?? row.order?.tracking_number ?? null,
        tracking_number: row.order?.tracking_number ?? null,
        consignee_name: row.order?.consignee_name ?? '',
        consignee_address: row.order?.consignee_address ?? '',
        consignee_phone: row.order?.consignee_phone ?? '',
        cod_amount: row.order?.cod_amount ?? 0,
        invoice_number: row.order?.invoice_number ?? null,
      })) ?? []

  const riderName = assignments[0]?.rider_name ?? data?.[0]?.rider?.name ?? 'Rider'

  return {
    riderName,
    scheduledDate,
    assignments,
  }
}

export async function removeAssignmentFromManifest(assignmentId: string) {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user || user.role !== 'supervisor') {
    throw new Error('Only supervisors can remove shipments.')
  }

  if (!assignmentId) {
    throw new Error('Missing assignment identifier.')
  }

  const { data: assignment, error: lookupError } = await supabase
    .from('rider_assignments')
    .select('id, scheduled_date')
    .eq('id', assignmentId)
    .maybeSingle()

  if (lookupError) {
    console.error('Failed to lookup assignment for removal:', lookupError)
    throw new Error('Unable to verify assignment.')
  }

  if (!assignment) {
    throw new Error('Assignment not found.')
  }

  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Karachi' })).toISOString().slice(0, 10)
  if (assignment.scheduled_date !== today) {
    throw new Error('Only today’s shipments can be removed.')
  }

  const { error: deleteError } = await supabase.from('rider_assignments').delete().eq('id', assignmentId)

  if (deleteError) {
    console.error('Failed to remove assignment:', deleteError)
    throw new Error('Unable to remove shipment.')
  }

  return { success: true }
}
