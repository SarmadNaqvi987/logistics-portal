import { redirect } from "next/navigation"

import InvoicePage from "./client"
import { getServerUser } from "@/lib/server-auth"
import type { Invoice } from "@/types"

const Page = async () => {
  const { user, supabase } = await getServerUser()

  if (!user) {
    redirect("/login")
  }

  let invoicesQuery = supabase.from("invoices").select("*").order("created_at", { ascending: false })

  if (user.role !== "super_admin" && user.company_id) {
    invoicesQuery = invoicesQuery.eq("company_id", user.company_id)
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
