import type { User } from "@/types"

type AppRole = User["role"]

/**
 * Status updates stay available to operational roles.
 * Viewer can view and search orders, and cannot change status,
 * payment status, or order details.
 */
export const ORDER_STATUS_UPDATE_ROLES: readonly AppRole[] = [
  "super_admin",
  "admin",
  "supervisor",
  "printer",
  "rider",
  "user",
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

/** Only Admin and Super Admin can edit order comments. */
export function canEditOrderComments(role: string | null | undefined): boolean {
  return role === "admin" || role === "super_admin"
}
