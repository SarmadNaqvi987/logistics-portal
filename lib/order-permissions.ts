import type { User } from "@/types"

type AppRole = User["role"]

/**
 * Status updates were previously allowed for any signed-in role.
 * Supervisor, Printer, and Rider keep that access. Viewer is included
 * for status only; payment and order edits stay restricted.
 */
export const ORDER_STATUS_UPDATE_ROLES: readonly AppRole[] = [
  "super_admin",
  "admin",
  "supervisor",
  "printer",
  "rider",
  "user",
  "viewer",
]

export function canUpdateOrderStatus(role: string | null | undefined): boolean {
  return !!role && (ORDER_STATUS_UPDATE_ROLES as readonly string[]).includes(role)
}

/** Payment status stays restricted for Viewer. */
export function canUpdatePaymentStatus(role: string | null | undefined): boolean {
  return !!role && role !== "viewer"
}

/** Order detail edits stay restricted for Viewer. */
export function canEditOrderDetails(role: string | null | undefined): boolean {
  return !!role && role !== "viewer"
}
