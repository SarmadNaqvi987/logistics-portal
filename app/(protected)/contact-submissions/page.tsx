import { redirect } from "next/navigation"

import InvoicePage from "./client"
import { getServerUser } from "@/lib/server-auth"

const Page = async () => {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  if (user.role !== "admin" && user.role !== "super_admin") {
    redirect("/dashboard")
  }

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
