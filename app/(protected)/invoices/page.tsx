import { supabase } from "@/lib/supabase"
import InvoicePage from "./client"

const Page = async () => {
  const { data: invoicesData, error: invoicesError } = await supabase.from("invoices").select("*").order("created_at", { ascending: false })
  if (invoicesError) {
    throw invoicesError
  }


  return (
    <InvoicePage invoicesdata={invoicesData} />
  )
}

export default Page