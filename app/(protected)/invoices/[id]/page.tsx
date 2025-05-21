import { supabase } from "@/lib/supabase"
import InvoicePage from "./client"
import { Invoice, Order } from "@/types"

const Page = async ({ params, }: { params: Promise<{ id?: string|undefined }> }) => {
  const _params = await params
  const { data: invoiceData, error: invoiceError } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", _params.id)
    .maybeSingle()
  console.log("invoiceData", invoiceData)
  if (invoiceError) throw invoiceError
  const { data: ordersData, error: ordersError } = await supabase
    .from("orders")
    .select(
      `
            *,
            items:order_items(*)
          `,
    )
    .eq("invoice_id", _params.id)
    .order("created_at", { ascending: false })
  if (ordersError) throw ordersError
  return (
    <InvoicePage invoiceData={invoiceData as unknown as Invoice} orderData={ordersData as Order[]}/>
  )
}

export default Page