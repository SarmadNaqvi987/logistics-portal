import { redirect } from "next/navigation"

import DashboardPage from "./client"
import { canAccessCompanyId, getAuthorizedCompanyIds } from "@/lib/company-access"
import { getServerUser } from "@/lib/server-auth"
import type { DashboardSummary, Order } from "@/types"
import { getAvailableCompaniesForUser, readSelectedCompanyIdFromCookies } from "@/lib/company-selection-server"

const Page = async ({ searchParams }: { searchParams: Promise<{ sort?: string }> }) => {
  const resolvedParams = await searchParams;
  const sort = resolvedParams.sort || 'daily';

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  const selectedCompanyId = await readSelectedCompanyIdFromCookies()
  const authorizedCompanyIds = await getAuthorizedCompanyIds(supabase, user)
  const availableCompanies = await getAvailableCompaniesForUser(user)
  let companyIdForFilter = selectedCompanyId

  if (
    companyIdForFilter &&
    (!canAccessCompanyId(authorizedCompanyIds, companyIdForFilter) ||
      !availableCompanies.some((company) => company.id === companyIdForFilter))
  ) {
    companyIdForFilter = null
  }

  if (!companyIdForFilter && user.role !== "super_admin") {
    companyIdForFilter = availableCompanies[0]?.id ?? null
  }

  let ordersData: Order[] = []

  if (authorizedCompanyIds === "all" || authorizedCompanyIds.length > 0) {
    let ordersQuery = supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .order("created_at", { ascending: false })

    if (companyIdForFilter) {
      ordersQuery = ordersQuery.eq("company_id", companyIdForFilter)
    } else if (authorizedCompanyIds !== "all") {
      ordersQuery = ordersQuery.in("company_id", authorizedCompanyIds)
    }

    const { data, error: ordersError } = await ordersQuery

    if (ordersError) {
      throw ordersError
    }

    ordersData = (data ?? []) as Order[]
  }

  const summaryParams: {
    timeframe: string
    company_id?: string | null
  } = {
    timeframe: sort,
    company_id: null
  }

  if (companyIdForFilter) {
    summaryParams.timeframe = sort,
      summaryParams.company_id = companyIdForFilter
  }

  const fallbackSummary: DashboardSummary = {
    totalInvoices: 0,
    totalShipments: 0,
    totalAmount: 0,
    totalPaid: 0,
    pendingAmount: 0,
    inProgressOrders: 0,
    returnOrders: 0,
    deliveredOrders: 0,
  }

  const { data, error } = await supabase.rpc("get_summary_data", summaryParams)
  console.log("Dashboard summary data:", data, "error:", error)

  const summary = error ? fallbackSummary : (data as DashboardSummary | null) ?? fallbackSummary

  return (
    <DashboardPage orders={ordersData} sort={sort} summary={summary} />
  )
}

export default Page
