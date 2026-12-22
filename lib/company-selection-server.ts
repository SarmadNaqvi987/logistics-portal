import { cookies } from "next/headers"

import { getAuthorizedCompanyIds } from "@/lib/company-access"
import { getServerClient } from "@/lib/server-auth"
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
    const { data, error } = await supabase
      .from("companies")
      .select("*")
      .eq("active", true)
      .order("name")

    if (error) {
      console.error("Failed to fetch companies:", error)
      throw new Error("Unable to load companies.")
    }

    return (data ?? []) as Company[]
  }

  const authorizedCompanyIds = await getAuthorizedCompanyIds(supabase, user)
  if (authorizedCompanyIds === "all" || authorizedCompanyIds.length === 0) {
    return []
  }

  const { data, error } = await supabase
    .from("companies")
    .select("*")
    .in("id", authorizedCompanyIds)
    .order("name")

  if (error) {
    console.error("Failed to fetch user companies:", error)
    throw new Error("Unable to load companies.")
  }

  const companies = ((data ?? []) as Company[]).filter((company) => company.active !== false)
  if (companies.length > 0) {
    return companies
  }

  if (user.company && authorizedCompanyIds.includes(user.company.id)) {
    return [user.company]
  }

  return (data ?? []) as Company[]
}
