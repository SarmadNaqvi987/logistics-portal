import { redirect } from "next/navigation"

import { getServerUser } from "@/lib/server-auth"
import type { Company, User } from "@/types"

import UsersPage from "./client"

const Page = async () => {
  const { user, supabase } = await getServerUser()

  if (!user) {
    redirect("/login")
  }

  const ALLOWED_ROLES = new Set(["super_admin", "admin", "supervisor"])

  if (!ALLOWED_ROLES.has(user.role)) {
    redirect("/dashboard")
  }

  let usersQuery = supabase
    .from("users")
    .select("*, company:companies!users_company_id_fkey(*)")
    .order("created_at", { ascending: false })

  if (user.role === "super_admin") {
    // no filter
  } else if (user.role === "admin") {
    if (user.company_id) {
      usersQuery = usersQuery.eq("company_id", user.company_id)
    }
  } else if (user.role === "supervisor") {
    usersQuery = usersQuery.eq("role", "rider")

    if (user.company_id) {
      usersQuery = usersQuery.eq("company_id", user.company_id)
    }
  }

  let usersData: (User & { company?: Company | null })[] = []

  const shouldFetchUsers = !(
    (user.role === "admin" || user.role === "supervisor") &&
    !user.company_id
  )

  if (shouldFetchUsers) {
    const { data, error } = await usersQuery

    if (error) {
      throw error
    }

    usersData = (data as (User & { company?: Company | null })[]) ?? []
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

  return <UsersPage usersData={usersData} companiesData={companies} />
}

export default Page
