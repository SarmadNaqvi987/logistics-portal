import { notFound, redirect } from "next/navigation"

import InvoicePage from "./client"
import { canAccessCompanyId, getAuthorizedCompanyIds } from "@/lib/company-access"
import { getServerUser } from "@/lib/server-auth"

const Page = async ({ params }: { params: Promise<{ id?: string }> }) => {
  const resolvedParams = await params
  const orderId = resolvedParams.id

  if (!orderId) {
    notFound()
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  const companyFilter = undefined
  // user.role !== "super_admin" && user.company_id ? { company_id: user.company_id } : undefined

  const [
    { data: orderData, error: orderError },
    { data: itemsData, error: itemsError },
    { data: statusData, error: statusError },
    { data: adviceData, error: adviceError },
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .match(companyFilter ?? {})
      .single(),
    supabase
      .from("order_items")
      .select("*")
      .eq("order_id", orderId)
      .match(companyFilter ?? {}),
    supabase
      .from("status_history")
      .select("*")
      .eq("order_id", orderId)
      .match(companyFilter ?? {})
      .order("created_at", { ascending: false }),
    supabase
      .from("shipper_advice_history")
      .select("*")
      .eq("order_id", orderId)
      .match(companyFilter ?? {})
      .order("created_at", { ascending: false }),
  ])

  if (orderError || itemsError || statusError || adviceError) {
    throw orderError || itemsError || statusError || adviceError
  }

  if (!orderData) {
    notFound()
  }

  const authorizedCompanyIds = await getAuthorizedCompanyIds(supabase, user)
  if (!canAccessCompanyId(authorizedCompanyIds, orderData.company_id)) {
    notFound()
  }

  return (
    <InvoicePage orderData={orderData} OrderItemData={itemsData} statusData={statusData} adviceData={adviceData} />
  )
}

export default Page
