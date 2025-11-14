import { cookies } from "next/headers"
import { SELECTED_COMPANY_COOKIE } from "@/lib/company-selection"

export function readSelectedCompanyIdFromCookies() {
  const cookie = cookies().get(SELECTED_COMPANY_COOKIE)
  return cookie?.value ?? null
}
