"use server"

import { getAvailableCompaniesForUser } from "@/lib/company-selection-server"
import { getServerUser } from "@/lib/server-auth"
import type { Company } from "@/types"

export async function fetchAvailableCompanies(): Promise<Company[]> {
  const authData = await getServerUser()
  const user = authData?.user ?? null

  if (!user) {
    throw new Error("You must be signed in to load companies.")
  }

  return getAvailableCompaniesForUser(user)
}
