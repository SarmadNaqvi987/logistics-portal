import { redirect } from "next/navigation"

import { getServerUser } from "@/lib/server-auth"
import { readSelectedCompanyIdFromCookies } from "@/lib/company-selection-server"
import SupervisorScanPage from './client'
import type { Company, User } from "@/types"

const Page = async () => {
    const authData = await getServerUser()
    const user = authData?.user ?? null
    const supabase = authData?.supabase!

    if (!user) {
        redirect("/login")
    }

    const ALLOWED_ROLES = new Set(["supervisor"])

    if (!ALLOWED_ROLES.has(user.role)) {
        redirect("/dashboard")
    }

    const selectedCompanyId = await readSelectedCompanyIdFromCookies().then((value) => value)

    // Determine company filter
    let companyIdForFilter = selectedCompanyId
    if (!companyIdForFilter && user.role !== "super_admin") {
        companyIdForFilter = user.company_id
    }

    // Fetch riders for the company
    let ridersQuery = supabase
        .from("users")
        .select("id, name, email, role, company_id")
        .eq("role", "rider")
        .eq("active", true)
        .order("name", { ascending: true })

    const { data: ridersData, error: ridersError } = await ridersQuery

    if (ridersError) {
        console.error("Error fetching riders:", ridersError)
        throw ridersError
    }

    const riders = (ridersData as User[]) ?? []

    return (
        <SupervisorScanPage riders={riders} />
    )
}

export default Page
