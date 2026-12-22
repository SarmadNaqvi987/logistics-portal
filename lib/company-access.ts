import type { User } from "@/types"

type CompanyAccessUser = Pick<User, "id" | "role" | "company_id">

type CompanyAccessClient = {
  from: (table: "user_companies") => any
}

/** Super Admin may access every company. Other roles use primary + linked companies. */
export async function getAuthorizedCompanyIds(
  supabase: CompanyAccessClient,
  user: CompanyAccessUser
): Promise<"all" | string[]> {
  if (user.role === "super_admin") {
    return "all"
  }

  const companyIds = new Set<string>()
  if (user.company_id) {
    companyIds.add(user.company_id)
  }

  const { data, error } = await supabase.from("user_companies").select("company_id").eq("user_id", user.id)
  if (error) {
    throw new Error("Unable to verify company access.")
  }

  for (const row of data ?? []) {
    if (row.company_id) {
      companyIds.add(row.company_id)
    }
  }

  return Array.from(companyIds)
}

export function canAccessCompanyId(
  authorizedCompanyIds: "all" | string[],
  companyId: string | null | undefined
): boolean {
  if (authorizedCompanyIds === "all") {
    return true
  }
  return !!companyId && authorizedCompanyIds.includes(companyId)
}
