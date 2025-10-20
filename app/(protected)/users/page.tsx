import { redirect } from "next/navigation"

import { getServerUser } from "@/lib/server-auth"
import type { Company, User } from "@/types"

import UsersPage from "./client"

const Page = async () => {
  const { user, supabase } = await getServerUser()

  if (!user) {
    redirect("/login")
  }

  if (user.role !== "admin" && user.role !== "super_admin") {
    redirect("/dashboard")
  }

  let usersQuery = supabase.from("users").select("*, company:companies(*)").order("created_at", { ascending: false })

  if (user.role !== "super_admin" && user.company_id) {
    usersQuery = usersQuery.eq("company_id", user.company_id)
  }

  const { data, error } = await usersQuery

  if (error) {
    throw error
  }

  let companies: Company[] = []

  if (user.role === "super_admin") {
    const { data: companiesData, error: companiesError } = await supabase
      .from("companies")
      .select("*")
      .order("name", { ascending: true })

    if (companiesError) {
      throw companiesError
    }

    companies = (companiesData as Company[]) ?? []
  } else if (user.company) {
    companies = [user.company]
  }

  return (
    <UsersPage usersData={(data as (User & { company?: Company | null })[]) ?? []} companiesData={companies} />
  )
}

export default Page
