import { supabase } from "@/lib/supabase"
import DashboardPage from "./client"

const Page = async ({ searchParams }: { searchParams: Promise<{ sort?: string }> }) => {
  const resolvedParams = await searchParams;
  const sort = resolvedParams.sort || 'daily';
  const { data: invoicesData, error: invoicesError } = await supabase
    .from("invoices")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10)

  if (invoicesError) {
    throw invoicesError
  }

  const { data, error } = await supabase.rpc('get_summary_data', {
    timeframe: sort, // 'daily', 'weekly', or 'monthly'
  })
  // // Fetch orders for summary
  // const { data: ordersData, error: ordersError } = await supabase.from("orders").select("*")

  // if (ordersError) {
  //   throw ordersError
  // }

    console.log("Invoices Data:", data,sort)

  return (
    <DashboardPage invoice={invoicesData} sort={sort} summary={data} />
  )
}

export default Page