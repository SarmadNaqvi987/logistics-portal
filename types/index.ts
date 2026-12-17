export type User = {
  id: string
  email: string
  name: string
  role: "super_admin" | "admin" | "supervisor" | "printer" | "rider" | "user" | "viewer"
  active: boolean
  company_id: string | null
  company?: Company | null
  memberships?: { company_id: string }[]
  // has_2fa_enabled: boolean
  created_at: string
}

export type Company = {
  id: string
  name: string
  active: boolean
  created_at: string
  created_by: string | null
  invoice_prefix?: string | null
  order_prefix?: string | null
}

/** The only order status values the app writes, in display order. */
export type OrderStatus =
  | "Booked"
  | "Picked"
  | "Arrived"
  | "In Transit"
  | "Arrived at Destination"
  | "On Route"
  | "Delivered"
  | "Undelivered"
  | "Return In-transit"
  | "Return To Shipper"
  | "Cancelled"
/** Values written before the status change; may still exist in stored rows. */
export type LegacyOrderStatus = "In Process" | "Out for Delivery" | "Re Attempt" | "Returned"
/** Anything that can be read back from orders.status. */
export type StoredOrderStatus = OrderStatus | LegacyOrderStatus
/** The only payment status values the app writes. */
export type PaymentStatus = "Received" | "Not Received"
/** Values written before the Received / Not Received change; may still exist in stored rows. */
export type LegacyPaymentStatus = "Yes" | "Cash" | "Online" | "N/A" | "No"
/** Anything that can be read back from orders.payment_status. */
export type StoredPaymentStatus = PaymentStatus | LegacyPaymentStatus
export type ShipperAdvice = "Reattempt" | "Fake Reason" | "Return Accepted" | "Reattempt with change address"
export type InvoiceStatus = "Pending" | "Partial" | "Paid" | "Overdue"
export type ApprovalStatus = "Pending" | "Approved" | "Rejected"
export type RiderProfileStatus = "Pending" | "Approved" | "Rejected"
export type RiderAssignmentStatus = "queued" | "in_progress" | "completed" | "locked"
export type OrderItem = {
  id: string
  order_id: string
  product_description: string
  product_detail: string
  quantity: number
  weight: number
  created_at: string
  company_id?: string | null
}

export type Order = {
  id: string
  order_id: string
  invoice_id?: string | null
  tracking_id?: string | null
  booking_date: string
  consignee_name: string
  consignee_address: string
  consignee_phone: string
  consignee_city: string
  cod_amount: number
  total_weight: number
  status: StoredOrderStatus
  payment_status: StoredPaymentStatus
  invoice_number?: string
  payment_id?: string | null
  created_at: string
  items?: OrderItem[]
  reason?: string | null
  company_id?: string | null
  tracking_number?: string | null
}

export type RiderProfile = {
  id: string
  user_id: string
  name: string
  phone: string
  cnic_address: string
  emergency_contact_name: string
  emergency_contact_relation: string
  emergency_contact_phone: string
  cnic_number: string
  date_of_birth: string
  driving_license_number?: string | null
  bike_registration_number: string
  declaration_confirmed: boolean
  status: RiderProfileStatus
  submitted_at: string
  approved_at?: string | null
  approved_by?: string | null
  rejection_reason?: string | null
}

export type RiderProfileWithUser = RiderProfile & {
  user?: Pick<User, "id" | "name" | "email" | "role"> | null
}

export type RiderAssignment = {
  id: string
  order_id: string
  rider_id: string
  scheduled_date: string
  sequence: number
  status: RiderAssignmentStatus
  status_locked_at?: string | null
  status_locked_reason?: string | null
  last_scan_event_id?: string | null
  created_at: string
  updated_at: string
}

export type RiderScanEvent = {
  id: string
  assignment_id: string
  rider_id: string
  order_id: string
  scanned_at: string
  scan_type: "initial" | "progress" | "complete" | "reattempt"
  status_after_scan: StoredOrderStatus
  metadata?: Record<string, any> | null
  created_at: string
}

export type RiderAssignmentWithOrder = RiderAssignment & {
  order?: Pick<
    Order,
    | "id"
    | "tracking_id"
    | "tracking_number"
    | "consignee_name"
    | "consignee_address"
    | "consignee_phone"
    | "cod_amount"
    | "invoice_number"
    | "status"
  > | null
  scan_events?: RiderScanEvent[]
}

export type RiderManifestRecord = {
  assignment_id: string
  rider_id: string
  rider_name: string
  scheduled_date: string
  sequence: number
  order_id: string
  tracking_id?: string | null
  tracking_number?: string | null
  consignee_name: string
  consignee_address: string
  consignee_phone: string
  cod_amount: number
  invoice_number?: string | null
  total_weight?: number
}

export type Invoice = {
  id: string
  invoice_number: string
  created_by: string
  created_at: string
  total_shipments: number
  total_amount: number
  total_paid: number
  status: InvoiceStatus
  cheque_number?: string
  cheque_date?: string
  orders?: Order[]
  company_id?: string | null
}

export type StatusHistory = {
  id: string
  order_id: string
  status: StoredOrderStatus
  updated_by: string
  created_at: string
  company_id?: string | null
}

export type ShipperAdviceHistory = {
  id: string
  order_id: string
  advice: ShipperAdvice
  updated_by: string
  created_at: string
  company_id?: string | null
}

export type DashboardSummary = {
  totalInvoices: number
  totalShipments: number
  totalAmount: number
  totalPaid: number
  pendingAmount: number
  inProgressOrders: number
  returnOrders: number
  deliveredOrders: number
}

export type ContactSubmissionStatus = "New" | "In Progress" | "Completed"

export type ContactSubmission = {
  id: string
  name: string
  email: string
  phone?: string
  message: string
  status: ContactSubmissionStatus
  notes?: string
  created_at: string
  updated_at: string
}

export type PendingOrderChange = {
  id: string
  order_id: string
  original_data: string // JSON string of original order
  new_data: string // JSON string of updated order
  requested_by: string
  requested_at: string
  status: ApprovalStatus
  reviewed_by?: string
  reviewed_at?: string
  comments?: string
}

export type PendingOrderItemChange = {
  id: string
  pending_order_change_id: string
  order_item_id: string
  action: "add" | "update" | "delete"
  original_data?: string // JSON string of original item (null for add)
  new_data?: string // JSON string of new item (null for delete)
}
