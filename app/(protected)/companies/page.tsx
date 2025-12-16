import { redirect } from "next/navigation"

import { getServerUser } from "@/lib/server-auth"
import type { Company, User } from "@/types"

import CompaniesClient from "./client"

export default async function CompaniesPage() {
  const authData = await getServerUser()
  const user = authData?.user ?? null
  const supabase = authData?.supabase!

  if (!user) {
    redirect("/login")
  }

  if (user.role !== "super_admin") {
    redirect("/dashboard")
  }

  const [{ data: companiesData, error: companiesError }, { data: usersData, error: usersError }] = await Promise.all([
    supabase.from("companies").select("*").order("created_at", { ascending: false }),
    supabase
      .from("users")
      .select("id, name, email, role, active, company_id, created_at, memberships:user_companies(company_id)")
      .order("created_at", { ascending: false }),
  ])

  if (companiesError) {
    throw companiesError
  }

  if (usersError) {
    throw usersError
  }

  return (
    <CompaniesClient
      companies={(companiesData as Company[]) ?? []}
      users={(usersData as (User & { company_id: string | null })[]) ?? []}
    />
  )
}
