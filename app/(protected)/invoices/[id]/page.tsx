import { notFound, redirect } from "next/navigation"

import InvoicePage from "./client"
import { Invoice, Order } from "@/types"
import { canAccessCompanyId, getAuthorizedCompanyIds } from "@/lib/company-access"
import { getServerUser } from "@/lib/server-auth"

const Page = async ({ params, }: { params: Promise<{ id?: string | undefined }> }) => {
  const _params = await params
  const invoiceId = _params.id

  if (!invoiceId) {
    notFound()
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  let invoiceQuery = supabase.from("invoices").select("*").eq("id", invoiceId).maybeSingle()
  // if (user.role !== "super_admin" && user.company_id) {
  //   invoiceQuery = invoiceQuery.eq("company_id", user.company_id)
  // }

  const { data: invoiceData, error: invoiceError } = await invoiceQuery

  console.log(invoiceData)
  if (invoiceError) throw invoiceError
  if (!invoiceData) notFound()

  const authorizedCompanyIds = await getAuthorizedCompanyIds(supabase, user)
  if (!canAccessCompanyId(authorizedCompanyIds, invoiceData.company_id)) {
    notFound()
  }

  let ordersQuery = supabase
    .from("orders")
    .select(
      `
            *,
            items:order_items(*)
          `,
    )
    .eq("invoice_id", invoiceId)
    .order("created_at", { ascending: false })

  // if (user.role !== "super_admin" && user.company_id) {
  //   ordersQuery = ordersQuery.eq("company_id", user.company_id)
  // }

  const { data: ordersData, error: ordersError } = await ordersQuery
  if (ordersError) throw ordersError
  const accessibleOrders = ((ordersData as Order[]) ?? []).filter((order) =>
    canAccessCompanyId(authorizedCompanyIds, order.company_id)
  )
  return <InvoicePage invoiceData={invoiceData as unknown as Invoice} orderData={accessibleOrders} />
}

export default Page
