import { redirect } from "next/navigation"
import dayjs from "dayjs"

import { getServerUser } from "@/lib/server-auth"
import type { Company, User } from "@/types"

import UsersPage from "./client"
import type { SupervisorDashboardData } from "./dashboard-data"
import { readSelectedCompanyIdFromCookies } from "@/lib/company-selection-server"

const Page = async (props: { searchParams?: Promise<{ [key: string]: string | string[] | undefined }> }) => {
  const searchParams = await props.searchParams
  const fromStr = typeof searchParams?.from === "string" ? searchParams.from : undefined
  const toStr = typeof searchParams?.to === "string" ? searchParams.to : undefined

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  const ALLOWED_ROLES = new Set(["super_admin", "admin", "supervisor"])

  if (!ALLOWED_ROLES.has(user.role)) {
    redirect("/dashboard")
  }

  const selectedCompanyId = await readSelectedCompanyIdFromCookies()
  let membershipCompanies: Company[] = []

  if (user.role === "super_admin") {
    const { data: companiesData, error: companiesError } = await supabase
      .from("companies")
      .select("*")
      .order("name", { ascending: true })

    if (companiesError) {
      throw companiesError
    }

    membershipCompanies = (companiesData as Company[]) ?? []
  } else {
    const { data: links, error: linksError } = await supabase
      .from("user_companies")
      .select("company:companies!user_companies_company_id_fkey(*)")
      .eq("user_id", user.id)

    if (linksError) {
      throw linksError
    }

    membershipCompanies = (links ?? [])
      .map((link) => link.company)
      .filter((company): company is Company => Boolean(company))
    membershipCompanies.sort((a, b) => a.name.localeCompare(b.name))
  }

  const defaultCompanyForFilter =
    user.role === "super_admin"
      ? null
      : selectedCompanyId ?? membershipCompanies[0]?.id ?? null

  const companyIdForFilter =
    user.role === "super_admin" ? selectedCompanyId : selectedCompanyId ?? defaultCompanyForFilter

  let usersQuery = supabase.from("users")

  if (user.role === "supervisor") {
    // Supervisors see only riders. Riders are not tagged with companies.
    usersQuery = usersQuery
      .select(
        "*, company:companies!users_company_id_fkey(*), memberships:user_companies!user_companies_user_id_fkey(company_id)",
      )
      .eq("role", "rider")
  } else {
    // Admins and Super Admins see users tagged with a company
    // Using !inner join on memberships ensures we only get users with at least one company
    usersQuery = usersQuery
      .select(
        "*, company:companies!users_company_id_fkey(*), memberships:user_companies!user_companies_user_id_fkey!inner(company_id)",
      )
      .neq("role", "super_admin")
      .neq("role", "supervisor")
      .neq("role", "printer")
      .neq("role", "rider")

    if (companyIdForFilter) {
      usersQuery = usersQuery.eq("memberships.company_id", companyIdForFilter)
    }
  }

  usersQuery = usersQuery.order("created_at", { ascending: false })


  let usersData: (User & { company?: Company | null; memberships?: { company_id: string }[] })[] = []

  const shouldFetchUsers =
    user.role === "super_admin" ||
    user.role === "supervisor" ||
    (user.role === "admin" && Boolean(companyIdForFilter))

  if (shouldFetchUsers) {
    console.log("Fetching users data with query:", user, usersQuery)
    const { data, error } = await usersQuery

    if (error) {
      throw error
    }
    console.log("Fetched users data:", data, typeof data, error)
    usersData = (data as (User & { company?: Company | null })[]) ?? []
  }

  const companies = membershipCompanies

  let dashboardData: SupervisorDashboardData | null = null
  let riderProfiles: any[] = []

  if (user.role === "supervisor") {
    dashboardData = await buildSupervisorDashboardData(supabase, usersData, fromStr, toStr)
    // Fetch rider profiles for the approvals tab
    const { fetchRiderProfiles } = await import("@/lib/riders-server")
    riderProfiles = await fetchRiderProfiles()
  }

  return (
    <UsersPage
      usersData={usersData}
      companiesData={companies}
      dashboardData={dashboardData}
      riderProfiles={riderProfiles}
    />
  )
}

const TIMELINE_WINDOW_DAYS = 14

type SupabaseServerClient = Awaited<ReturnType<typeof getServerUser>>["supabase"]

type DashboardAssignmentRecord = {
  rider_id: string
  status: string | null
  scheduled_date: string | null
  created_at: string | null
  updated_at: string | null
  order: {
    status?: string | null
  } | null
}

type TimelineBucket = {
  total: number
  completed: number
  cancelled: number
  reattempt: number
}

type RiderPerformanceStats = {
  riderId: string
  name: string
  completedAssignments: number
  deliverySecondsSum: number
  deliveryCount: number
  cancellationCount: number
  reattemptCount: number
}

async function buildSupervisorDashboardData(
  supabase: SupabaseServerClient,
  riders: (User & { company?: Company | null })[],
  fromStr?: string,
  toStr?: string,
): Promise<SupervisorDashboardData> {
  const riderIds = riders.map((rider) => rider.id)
  const riderLookup = new Map(riders.map((rider) => [rider.id, rider]))
  const timelineMap = new Map<string, TimelineBucket>()
  const statsMap = new Map<string, RiderPerformanceStats>()

  const startDay = fromStr ? dayjs(fromStr).startOf("day") : dayjs().subtract(15, "day").startOf("day")
  const endDay = toStr ? dayjs(toStr).endOf("day") : dayjs().endOf("day")

  const startDate = startDay.format("YYYY-MM-DD")
  const endDate = endDay.format("YYYY-MM-DD")

  const timelineWindowDaysCount = Math.max(1, endDay.diff(startDay, "day") + 1)

  if (riderIds.length > 0) {
    const { data: assignmentsData, error: assignmentsError } = await supabase
      .from("rider_assignments")
      .select(
        `
          id,
          rider_id,
          status,
          scheduled_date,
          created_at,
          updated_at,
          order:orders!rider_assignments_order_id_fkey (
            status
          )
        `,
      )
      .in("rider_id", riderIds)
      .gte("scheduled_date", startDate)
      .lte("scheduled_date", endDate)

    if (assignmentsError) {
      throw assignmentsError
    }

    const assignments = (assignmentsData ?? []) as DashboardAssignmentRecord[]

    assignments.forEach((assignment) => {
      const rider = riderLookup.get(assignment.rider_id)
      if (!rider) {
        return
      }

      const normalizedStatus = normalizeStatus(assignment.order?.status)
      const bucketKeySource = assignment.scheduled_date ?? assignment.created_at
      if (bucketKeySource) {
        const bucketKey = dayjs(bucketKeySource).format("YYYY-MM-DD")
        const existingBucket = timelineMap.get(bucketKey) ?? {
          total: 0,
          completed: 0,
          cancelled: 0,
          reattempt: 0,
        }
        existingBucket.total += 1
        if (assignment.status === "completed") {
          existingBucket.completed += 1
        }
        if (isCancelledStatus(normalizedStatus)) {
          existingBucket.cancelled += 1
        }
        if (isReattemptStatus(normalizedStatus)) {
          existingBucket.reattempt += 1
        }
        timelineMap.set(bucketKey, existingBucket)
      }

      const existingStats =
        statsMap.get(assignment.rider_id) ??
        ({
          riderId: assignment.rider_id,
          name: rider.name ?? rider.email ?? "Unknown rider",
          completedAssignments: 0,
          deliverySecondsSum: 0,
          deliveryCount: 0,
          cancellationCount: 0,
          reattemptCount: 0,
        } as RiderPerformanceStats)

      if (assignment.status === "completed") {
        existingStats.completedAssignments += 1
        if (assignment.created_at && assignment.updated_at) {
          const created = dayjs(assignment.created_at)
          const updated = dayjs(assignment.updated_at)
          if (created.isValid() && updated.isValid()) {
            const durationSeconds = updated.diff(created, "second")
            if (durationSeconds > 0) {
              existingStats.deliverySecondsSum += durationSeconds
              existingStats.deliveryCount += 1
            }
          }
        }
      }

      if (isCancelledStatus(normalizedStatus)) {
        existingStats.cancellationCount += 1
      }

      if (isReattemptStatus(normalizedStatus)) {
        existingStats.reattemptCount += 1
      }

      statsMap.set(assignment.rider_id, existingStats)
    })
  }

  const activityTimeline = Array.from({ length: timelineWindowDaysCount }, (_, index) => {
    const day = startDay.add(index, "day")
    const key = day.format("YYYY-MM-DD")
    const bucket = timelineMap.get(key) ?? { total: 0, completed: 0, cancelled: 0, reattempt: 0 }
    return {
      date: key,
      label: day.format("DD MMM"),
      total: bucket.total,
      completed: bucket.completed,
      cancelled: bucket.cancelled,
      reattempt: bucket.reattempt,
    }
  })

  const statsList = Array.from(statsMap.values())

  let topPerformerStat: RiderPerformanceStats | null = null
  statsList.forEach((stat) => {
    if (stat.deliveryCount === 0) {
      return
    }
    if (!topPerformerStat) {
      topPerformerStat = stat
      return
    }
    const currentAverage = stat.deliverySecondsSum / stat.deliveryCount
    const bestAverage = topPerformerStat.deliverySecondsSum / topPerformerStat.deliveryCount
    if (currentAverage < bestAverage) {
      topPerformerStat = stat
    }
  })

  let topCancelledStat: RiderPerformanceStats | null = null
  let topReattemptStat: RiderPerformanceStats | null = null

  statsList.forEach((stat) => {
    if (!topCancelledStat || stat.cancellationCount > topCancelledStat.cancellationCount) {
      topCancelledStat = stat
    }
    if (!topReattemptStat || stat.reattemptCount > topReattemptStat.reattemptCount) {
      topReattemptStat = stat
    }
  })

  const topPerformer = topPerformerStat
    ? {
      riderId: topPerformerStat.riderId,
      name: topPerformerStat.name,
      averageDeliverySeconds: topPerformerStat.deliverySecondsSum / topPerformerStat.deliveryCount,
      completedAssignments: topPerformerStat.completedAssignments,
    }
    : undefined

  const topCancelledRider =
    topCancelledStat && topCancelledStat.cancellationCount > 0
      ? {
        riderId: topCancelledStat.riderId,
        name: topCancelledStat.name,
        cancelledCount: topCancelledStat.cancellationCount,
      }
      : undefined

  const topReattemptRider =
    topReattemptStat && topReattemptStat.reattemptCount > 0
      ? {
        riderId: topReattemptStat.riderId,
        name: topReattemptStat.name,
        reattemptCount: topReattemptStat.reattemptCount,
      }
      : undefined

  return {
    topPerformer,
    topCancelledRider,
    topReattemptRider,
    activityTimeline,
  }
}

function normalizeStatus(value?: string | null): string {
  return value?.toLowerCase().replace(/\s+/g, "") ?? ""
}

function isCancelledStatus(normalized: string): boolean {
  return normalized === "cancelled" || normalized === "canceled"
}

function isReattemptStatus(normalized: string): boolean {
  // "Undelivered" replaced "Re Attempt" and keeps the reattempt behaviour
  return normalized.includes("reattempt") || normalized === "undelivered"
}

export default Page
