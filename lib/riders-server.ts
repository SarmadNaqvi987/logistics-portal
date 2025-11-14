"use server"

import "server-only"

import { getServerClient } from "@/lib/server-auth"
import type {
  RiderAssignmentWithOrder,
  RiderProfile,
  RiderProfileStatus,
  RiderProfileWithUser,
  RiderScanEvent,
  User,
} from "@/types"

type EnsureRiderResult = {
  supabase: Awaited<ReturnType<typeof getServerClient>>
  user: User | null
  sessionUserId: string | null
  sessionEmail: string | null
}

const DEFAULT_RIDER_STATUS: RiderProfileStatus = "Pending"

export async function ensureRiderUserRecord(): Promise<EnsureRiderResult> {
  const supabase = await getServerClient()

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.user) {
    return {
      supabase,
      user: null,
      sessionUserId: null,
      sessionEmail: null,
    }
  }

  const sessionUserId = session.user.id
  const sessionEmail = session.user.email ?? null
  const displayName =
    (session.user.user_metadata?.full_name as string | undefined)?.trim() ||
    (session.user.user_metadata?.name as string | undefined)?.trim() ||
    session.user.user_metadata?.given_name ||
    session.user.user_metadata?.preferred_username ||
    (sessionEmail ? sessionEmail.split("@")[0] : null) ||
    "Rider"

  const { data: existingUser, error: existingUserError } = await supabase
    .from("users")
    .select("id, email, name, role, active, company_id, created_at")
    .eq("id", sessionUserId)
    .maybeSingle()

  if (existingUserError) {
    console.error("Failed to look up rider user record:", existingUserError)
    return {
      supabase,
      user: null,
      sessionUserId,
      sessionEmail,
    }
  }

  if (existingUser) {
    if (existingUser.role !== "rider") {
      const { data: promotedUser, error: promoteError } = await supabase
        .from("users")
        .update({ role: "rider", active: true })
        .eq("id", sessionUserId)
        .select("id, email, name, role, active, company_id, created_at")
        .maybeSingle()

      if (promoteError) {
        console.error("Failed to promote user to rider:", promoteError)
        return {
          supabase,
          user: existingUser as User,
          sessionUserId,
          sessionEmail,
        }
      }

      return {
        supabase,
        user: (promotedUser ?? existingUser) as User,
        sessionUserId,
        sessionEmail,
      }
    }

    return {
      supabase,
      user: existingUser as User,
      sessionUserId,
      sessionEmail,
    }
  }

  const now = new Date().toISOString()
  const newUser: Partial<User> = {
    id: sessionUserId,
    email: sessionEmail ?? "",
    name: displayName,
    role: "rider",
    active: true,
    company_id: null,
    created_at: now,
  }

  const { data: insertedUser, error: insertError } = await supabase
    .from("users")
    .insert({
      ...newUser,
      id: sessionUserId,
      email: newUser.email ?? "",
      name: newUser.name ?? "Rider",
      role: "rider",
      active: true,
      company_id: null,
      created_at: now,
    })
    .select("id, email, name, role, active, company_id, created_at")
    .single()

  if (insertError) {
    console.error("Failed to create rider user record:", insertError)
    return {
      supabase,
      user: null,
      sessionUserId,
      sessionEmail,
    }
  }

  return {
    supabase,
    user: insertedUser as User,
    sessionUserId,
    sessionEmail,
  }
}

export async function fetchRiderProfile(userId: string) {
  const supabase = await getServerClient()

  const { data, error } = await supabase
    .from("rider_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle()

  if (error) {
    console.error("Failed to fetch rider profile:", error)
    return null
  }

  return data as RiderProfile | null
}

export async function fetchRiderProfiles(options?: { status?: RiderProfileStatus }) {
  const supabase = await getServerClient()

  let query = supabase
    .from("rider_profiles")
    .select(
      `
        *,
        user:users!rider_profiles_user_id_fkey (
          id,
          email,
          name,
          role
        )
      `,
    )
    .order("submitted_at", { ascending: false })

  if (options?.status) {
    query = query.eq("status", options.status)
  }

  const { data, error } = await query

  if (error) {
    console.error("Failed to fetch rider profiles:", error)
    return []
  }

  return (data ?? []) as RiderProfileWithUser[]
}

export type RiderProfilePayload = Omit<
  RiderProfile,
  "id" | "user_id" | "status" | "submitted_at" | "approved_at" | "approved_by" | "rejection_reason"
>

type ApprovedRider = {
  profile_id: string
  rider_id: string
  rider_name: string
  contact: string | null
  email: string | null
}

export async function fetchApprovedRiders(): Promise<ApprovedRider[]> {
  const supabase = await getServerClient()

  const { data, error } = await supabase
    .from("rider_profiles")
    .select(
      `
        id,
        name,
        phone,
        user_id,
        user:users!rider_profiles_user_id_fkey (
          id,
          name,
          email
        )
      `,
    )
    .eq("status", "Approved")
    .order("name", { ascending: true })

  if (error) {
    console.error("Failed to fetch approved riders:", error)
    return []
  }

  return (
    data?.map((row) => ({
      profile_id: row.id,
      rider_id: row.user?.id ?? row.user_id,
      rider_name: row.user?.name ?? row.name,
      contact: row.phone,
      email: row.user?.email ?? null,
    })) ?? []
  )
}

export async function fetchRiderAssignmentsForDate(
  riderId: string,
  scheduledDate: string,
): Promise<RiderAssignmentWithOrder[]> {
  const supabase = await getServerClient()

  const { data, error } = await supabase
    .from("rider_assignments")
    .select(
      `
        id,
        rider_id,
        order_id,
        scheduled_date,
        sequence,
        status,
        status_locked_at,
        status_locked_reason,
        last_scan_event_id,
        created_at,
        updated_at,
        order:orders!rider_assignments_order_id_fkey (
          id,
          tracking_id,
          tracking_number,
          consignee_name,
          consignee_address,
          consignee_phone,
          cod_amount,
          invoice_number,
          status
        ),
        scan_events:rider_scan_events!rider_scan_events_assignment_id_fkey (
          id,
          assignment_id,
          rider_id,
          order_id,
          scan_type,
          status_after_scan,
          scanned_at,
          metadata,
          created_at
        )
      `,
    )
    .eq("rider_id", riderId)
    .eq("scheduled_date", scheduledDate)
    .order("sequence", { ascending: true })

  if (error) {
    console.error("Failed to fetch rider assignments:", error)
    return []
  }

  return (data ?? []).map((assignment) => ({
    ...assignment,
    order: assignment.order ?? null,
    scan_events: (assignment.scan_events ?? []) as RiderScanEvent[],
  }))
}

export async function fetchSingleRiderAssignment(
  riderId: string,
  assignmentId: string,
): Promise<RiderAssignmentWithOrder | null> {
  const supabase = await getServerClient()

  const { data, error } = await supabase
    .from("rider_assignments")
    .select(
      `
        id,
        rider_id,
        order_id,
        scheduled_date,
        sequence,
        status,
        status_locked_at,
        status_locked_reason,
        last_scan_event_id,
        created_at,
        updated_at,
        order:orders!rider_assignments_order_id_fkey (
          id,
          tracking_id,
          tracking_number,
          consignee_name,
          consignee_address,
          consignee_phone,
          cod_amount,
          invoice_number,
          status
        )
      `,
    )
    .eq("id", assignmentId)
    .eq("rider_id", riderId)
    .maybeSingle()

  if (error) {
    console.error("Failed to fetch assignment:", error)
    return null
  }

  return data
    ? {
        ...data,
        order: data.order ?? null,
        scan_events: undefined,
      }
    : null
}

export async function upsertRiderProfile(
  supabase: Awaited<ReturnType<typeof getServerClient>>,
  userId: string,
  payload: RiderProfilePayload,
) {
  const { data, error } = await supabase
    .from("rider_profiles")
    .upsert(
      {
        id: crypto.randomUUID(),
        user_id: userId,
        ...payload,
        status: DEFAULT_RIDER_STATUS,
        submitted_at: new Date().toISOString(),
        approved_at: null,
        approved_by: null,
        rejection_reason: null,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .single()

  if (error) {
    console.error("Failed to upsert rider profile:", error)
    throw error
  }

  return data as RiderProfile
}
