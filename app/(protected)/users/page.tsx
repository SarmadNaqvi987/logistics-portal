import { supabase } from "@/lib/supabase"
import InvoicePage from "./client"

const Page = async () => {
  const { data, error } = await supabase.from("users").select("*").order("created_at", { ascending: false })

  if (error) {
    throw error
  }


  return (
    <InvoicePage usersData={data} />
  )
}

export default Page