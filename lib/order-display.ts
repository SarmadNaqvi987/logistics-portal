import type { Order, OrderStatus, PaymentStatus } from "@/types"

/**
 * Total pieces for an order, summed from order_items.quantity.
 * Never derived from cod_amount. Returns null when items were not loaded
 * (the query must select `items:order_items(*)`).
 */
export function getOrderQuantity(order: Pick<Order, "items">): number | null {
  if (!order.items) return null
  return order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
}

/** Product details of all order items, comma separated. Null when items were not loaded. */
export function getOrderProductDetail(order: Pick<Order, "items">): string | null {
  if (!order.items) return null
  return order.items
    .map((item) => item.product_detail?.trim())
    .filter(Boolean)
    .join(", ")
}

// ---------------------------------------------------------------------------
// Payment status
// ---------------------------------------------------------------------------

export const PAYMENT_RECEIVED: PaymentStatus = "Received"
export const PAYMENT_NOT_RECEIVED: PaymentStatus = "Not Received"

/** Options offered in every payment dropdown, in display order. */
export const PAYMENT_STATUS_OPTIONS: readonly PaymentStatus[] = [PAYMENT_RECEIVED, PAYMENT_NOT_RECEIVED]

/**
 * Stored values (compared trimmed, case-insensitive) that mean the payment was received:
 * "Received" plus legacy "Yes" (May 2025), "Cash" and "Online".
 * Everything else, including legacy "No" and "N/A", means Not Received.
 * Keep in sync with scripts/payment-status/convert_legacy_payment_status.sql.
 */
const LEGACY_RECEIVED_VALUES = new Set(["received", "yes", "cash", "online"])

export function isValidPaymentStatus(value: unknown): value is PaymentStatus {
  return value === PAYMENT_RECEIVED || value === PAYMENT_NOT_RECEIVED
}

/** True when the stored value means the payment was received (new or legacy values). */
export function isPaymentReceived(value: string | null | undefined): boolean {
  if (value === PAYMENT_RECEIVED) return true
  return LEGACY_RECEIVED_VALUES.has(String(value ?? "").trim().toLowerCase())
}

/**
 * Maps any stored value to Received / Not Received.
 * Yes, Cash, Online -> Received; No, N/A, empty or unknown -> Not Received.
 */
export function normalizePaymentStatus(value: string | null | undefined): PaymentStatus {
  return isPaymentReceived(value) ? PAYMENT_RECEIVED : PAYMENT_NOT_RECEIVED
}

export function getPaymentStatusColor(value: string | null | undefined): "success" | "warning" {
  return isPaymentReceived(value) ? "success" : "warning"
}

// ---------------------------------------------------------------------------
// Order status
// ---------------------------------------------------------------------------

export const ORDER_STATUS = {
  BOOKED: "Booked",
  PICKED: "Picked",
  ARRIVED: "Arrived",
  IN_TRANSIT: "In Transit",
  ARRIVED_AT_DESTINATION: "Arrived at Destination",
  ON_ROUTE: "On Route",
  DELIVERED: "Delivered",
  UNDELIVERED: "Undelivered",
  RETURN_IN_TRANSIT: "Return In-transit",
  RETURN_TO_SHIPPER: "Return To Shipper",
  CANCELLED: "Cancelled",
} as const satisfies Record<string, OrderStatus>

/** Options offered in every status dropdown, in the approved display order. */
export const ORDER_STATUS_OPTIONS: readonly OrderStatus[] = [
  ORDER_STATUS.BOOKED,
  ORDER_STATUS.PICKED,
  ORDER_STATUS.ARRIVED,
  ORDER_STATUS.IN_TRANSIT,
  ORDER_STATUS.ARRIVED_AT_DESTINATION,
  ORDER_STATUS.ON_ROUTE,
  ORDER_STATUS.DELIVERED,
  ORDER_STATUS.UNDELIVERED,
  ORDER_STATUS.RETURN_IN_TRANSIT,
  ORDER_STATUS.RETURN_TO_SHIPPER,
  ORDER_STATUS.CANCELLED,
]

const statusKey = (value: string | null | undefined) => String(value ?? "").trim().toLowerCase()

/**
 * Stored value (trimmed, case-insensitive) -> current status.
 * Legacy: In Process -> Booked, Out for Delivery -> On Route,
 * Re Attempt -> Undelivered, Returned -> Return To Shipper.
 * Keep in sync with scripts/order-status/convert_legacy_order_status.sql.
 */
const ORDER_STATUS_LOOKUP: ReadonlyMap<string, OrderStatus> = new Map<string, OrderStatus>([
  ...ORDER_STATUS_OPTIONS.map((s) => [statusKey(s), s] as [string, OrderStatus]),
  ["in process", ORDER_STATUS.BOOKED],
  ["out for delivery", ORDER_STATUS.ON_ROUTE],
  ["re attempt", ORDER_STATUS.UNDELIVERED],
  ["re-attempt", ORDER_STATUS.UNDELIVERED],
  ["reattempt", ORDER_STATUS.UNDELIVERED],
  ["returned", ORDER_STATUS.RETURN_TO_SHIPPER],
])

export function isValidOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUS_OPTIONS as readonly string[]).includes(value)
}

/** Maps any stored value (new or legacy) to the current status; null when unrecognised. */
export function normalizeOrderStatus(value: string | null | undefined): OrderStatus | null {
  return ORDER_STATUS_LOOKUP.get(statusKey(value)) ?? null
}

/** Display label: the current status name, or the raw value when unrecognised. */
export function getOrderStatusLabel(value: string | null | undefined): string {
  return normalizeOrderStatus(value) ?? String(value ?? "")
}

const ORDER_STATUS_DESCRIPTIONS: Partial<Record<OrderStatus, string>> = {
  Booked: "Shipment booking has been successfully created in the system.",
  Picked: "Shipment has been collected from the customer.",
  Arrived: "Shipment has arrived at the originating hub or facility.",
  "In Transit": "Shipment is moving to concern Destination.",
  "Arrived at Destination": "Shipment has arrived at the destination hub.",
  "On Route": "Shipment has been assigned to a rider and is out for delivery.",
  Delivered: "Shipment has either been successfully delivered.",
  Undelivered: "Shipment has either been refused or customer not available.",
  "Return In-transit": "Shipment has either been return to origin.",
  "Return To Shipper": "Shipment has either been return to customer.",
}

/** Short public/status-history description for the 10 shipment statuses. */
export function getOrderStatusDescription(value: string | null | undefined): string | null {
  const status = normalizeOrderStatus(value)
  return status ? ORDER_STATUS_DESCRIPTIONS[status] ?? null : null
}

export const isDeliveredStatus = (value: string | null | undefined) =>
  normalizeOrderStatus(value) === ORDER_STATUS.DELIVERED
export const isCancelledStatus = (value: string | null | undefined) =>
  normalizeOrderStatus(value) === ORDER_STATUS.CANCELLED
/** Undelivered (formerly Re Attempt): keeps the reattempt behaviour. */
export const isUndeliveredStatus = (value: string | null | undefined) =>
  normalizeOrderStatus(value) === ORDER_STATUS.UNDELIVERED
/** Return To Shipper (formerly Returned). */
export const isReturnToShipperStatus = (value: string | null | undefined) =>
  normalizeOrderStatus(value) === ORDER_STATUS.RETURN_TO_SHIPPER
/** On Route (formerly Out for Delivery). */
export const isOnRouteStatus = (value: string | null | undefined) =>
  normalizeOrderStatus(value) === ORDER_STATUS.ON_ROUTE

export type OrderStatusColor = "default" | "primary" | "secondary" | "info" | "success" | "warning" | "error"

const ORDER_STATUS_COLORS: Record<OrderStatus, OrderStatusColor> = {
  Booked: "default",
  Picked: "info",
  Arrived: "info",
  "In Transit": "info",
  "Arrived at Destination": "info",
  "On Route": "primary",
  Delivered: "success",
  Undelivered: "warning",
  "Return In-transit": "secondary",
  "Return To Shipper": "error",
  Cancelled: "error",
}

export function getOrderStatusColor(value: string | null | undefined): OrderStatusColor {
  const status = normalizeOrderStatus(value)
  return status ? ORDER_STATUS_COLORS[status] : "default"
}
