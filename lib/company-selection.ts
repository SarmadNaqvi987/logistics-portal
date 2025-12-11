export const SELECTED_COMPANY_COOKIE = "selected_company_id"

export function readSelectedCompanyIdFromDocument(): string | null {
  if (typeof document === "undefined") {
    return null
  }

  const cookieValue = document.cookie
    .split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${SELECTED_COMPANY_COOKIE}=`))

  if (!cookieValue) {
    return null
  }

  const [, rawValue] = cookieValue.split("=")
  const decoded = decodeURIComponent(rawValue ?? "")

  if (!decoded || decoded.toLowerCase() === "all") {
    return null
  }

  return decoded
}

export function writeSelectedCompanyIdToDocument(value: string | null) {
  if (typeof document === "undefined") {
    return
  }

  if (!value) {
    document.cookie = `${SELECTED_COMPANY_COOKIE}=; Path=/; Max-Age=0`
    return
  }

  const encoded = encodeURIComponent(value)
  document.cookie = `${SELECTED_COMPANY_COOKIE}=${encoded}; Path=/; Max-Age=${60 * 60 * 24 * 30}`
}
