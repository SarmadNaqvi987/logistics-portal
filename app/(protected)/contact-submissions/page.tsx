import { supabase } from "@/lib/supabase"
import InvoicePage from "./client"

const Page = async () => {
  const { data, error } = await supabase
    .from("contact_submissions")
    .select("*")
    .order("created_at", { ascending: false })
  if (error) {
    throw error
  }


  return (
    <InvoicePage submissionsData={data} />
  )
}

export default Page