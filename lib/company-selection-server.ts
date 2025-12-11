import { cookies } from "next/headers"
// import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import { getServerClient } from '@/lib/server-auth'
import type { User, Company } from "@/types"
import { SELECTED_COMPANY_COOKIE } from "@/lib/company-selection"

export async function readSelectedCompanyIdFromCookies() {
  const cookieStore = await cookies()
  const cookie = cookieStore.get(SELECTED_COMPANY_COOKIE)
  const value = cookie?.value ?? null
  if (!value || value.toLowerCase() === "all") {
    return null
  }
  return value
}

export async function getAvailableCompaniesForUser(user: User | null): Promise<Company[]> {
  if (!user) {
    return []
  }

  const supabase = await getServerClient()

  if (user.role === "super_admin") {
    // Super admin can see all active companies
    const { data, error } = await supabase
      .from("companies")
      .select("*")
      .eq("active", true)
      .order("name")

    if (error) {
      console.error("Failed to fetch companies:", error)
      return []
    }

    return (data ?? []) as Company[]
  }

  // For other users, fetch their assigned active companies
  const { data: links, error } = await supabase
    .from("user_companies")
    .select("company:companies!user_companies_company_id_fkey(*)")
    .eq("user_id", user.id)

  if (error) {
    console.error("Failed to fetch user companies:", error)
    return []
  }

  const companies = (links ?? [])
    .map((link: any) => link.company)
    .filter((company): company is Company => Boolean(company) && company.active === true)

  companies.sort((a, b) => a.name.localeCompare(b.name))

  return companies
}
