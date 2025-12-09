import { redirect } from "next/navigation"

import InvoicePage from "./client"
import { getServerUser } from "@/lib/server-auth"
import type { Invoice } from "@/types"
import { readSelectedCompanyIdFromCookies } from "@/lib/company-selection-server"

const Page = async () => {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  const selectedCompanyId = await readSelectedCompanyIdFromCookies().then((value) => value)
  const companyIdForFilter = selectedCompanyId ?? (user.role !== "super_admin" ? user.company_id : null)

  let invoicesQuery = supabase.from("invoices").select("*").order("created_at", { ascending: false })
  if (companyIdForFilter) {
    invoicesQuery = invoicesQuery.eq("company_id", companyIdForFilter)
  }

  const { data: invoicesData, error: invoicesError } = await invoicesQuery

  if (invoicesError) {
    throw invoicesError
  }

  return (
    <InvoicePage invoicesdata={(invoicesData as Invoice[]) ?? []} />
  )
}

export default Page
