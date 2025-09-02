import { supabase } from "@/lib/supabase"
import DashboardPage from "./client"

const Page = async ({ searchParams }: { searchParams: Promise<{ sort?: string }> }) => {

  return (
    <DashboardPage />
  )
}

export default Page