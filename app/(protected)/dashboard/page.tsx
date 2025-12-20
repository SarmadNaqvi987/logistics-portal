import { redirect } from "next/navigation"

import DashboardPage from "./client"
import { getServerUser } from "@/lib/server-auth"
import type { DashboardSummary } from "@/types"
import { readSelectedCompanyIdFromCookies } from "@/lib/company-selection-server"

const Page = async ({ searchParams }: { searchParams: Promise<{ sort?: string }> }) => {
  const resolvedParams = await searchParams;
  const sort = resolvedParams.sort || 'daily';

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  const selectedCompanyId = await readSelectedCompanyIdFromCookies().then((value) => value)
  let companyIdForFilter = selectedCompanyId

  if (!companyIdForFilter) {
    if (user.role === "super_admin") {
      companyIdForFilter = null
    } else {
      // Fallback to user.company_id first
      if (user.company_id) {
        companyIdForFilter = user.company_id
      } else {
        // If no primary company_id, fetch from memberships and take the first one
        const { data: memberships } = await supabase
          .from("user_companies")
          .select("company:companies!user_companies_company_id_fkey(id, name)")
          .eq("user_id", user.id)

        if (memberships) {
          const companies = memberships
            .map((m: any) => m.company)
            .filter(Boolean)
            .sort((a: any, b: any) => a.name.localeCompare(b.name))

          if (companies.length > 0) {
            companyIdForFilter = companies[0].id
          }
        }
      }
    }
  }

  let invoicesQuery = supabase
    .from("invoices")
    .select("*")
    .order("created_at", { ascending: false })

  if (companyIdForFilter) {
    invoicesQuery = invoicesQuery.eq("company_id", companyIdForFilter)
  }

  const { data: invoicesData, error: invoicesError } = await invoicesQuery

  if (invoicesError) {
    throw invoicesError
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

  // if (user.role !== "super_admin" && user.company_id) {
  //   summaryParams.company_id = user.company_id
  // }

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
    <DashboardPage invoice={invoicesData} sort={sort} summary={summary} />
  )
}

export default Page
