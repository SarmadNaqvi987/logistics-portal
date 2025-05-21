import { supabase } from "@/lib/supabase"
import InvoicePage from "./client"

const Page = async ({ params, }: { params: Promise<{ id?: string | undefined }> }) => {
  const _params = await params
  const orderId = _params.id;
  // Run all Supabase queries concurrently
  const [
    { data: orderData, error: orderError },
    { data: itemsData, error: itemsError },
    { data: statusData, error: statusError },
    { data: adviceData, error: adviceError }
  ] = await Promise.all([
    supabase.from("orders").select("*").eq("id", orderId).single(),
    supabase.from("order_items").select("*").eq("order_id", orderId),
    supabase.from("status_history").select("*").eq("order_id", orderId).order("created_at", { ascending: false }),
    supabase.from("shipper_advice_history").select("*").eq("order_id", orderId).order("created_at", { ascending: false }),
  ]);

  console.log("orderData", itemsData)
  // Collect and throw errors if any
  if (orderError || itemsError || statusError || adviceError) {
    throw orderError || itemsError || statusError || adviceError;
  }


  return (
    <InvoicePage
      orderData={orderData}
      OrderItemData={itemsData}
      statusData={statusData}
      adviceData={adviceData}

    />
  )
}

export default Page