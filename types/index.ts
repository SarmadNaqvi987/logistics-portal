export type User = {
  id: string
  email: string
  name: string
  role: "super_admin" | "admin" | "user" | "viewer"
  active: boolean
  company_id: string | null
  company?: Company | null
  // has_2fa_enabled: boolean
  created_at: string
}

export type Company = {
  id: string
  name: string
  active: boolean
  created_at: string
  created_by: string | null
}

export type OrderStatus = "Delivered" | "Cancelled" | "In Transit" | "Re Attempt" | "In Process"
export type PaymentStatus = "Cash" | "Online" | "N/A" | "No"
export type ShipperAdvice = "Reattempt" | "Fake Reason" | "Return Accepted" | "Reattempt with change address"
export type InvoiceStatus = "Pending" | "Partial" | "Paid" | "Overdue"
export type ApprovalStatus = "Pending" | "Approved" | "Rejected"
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
  order_id:string
  invoice_id?: string | null
  tracking_id?: string | null
  booking_date: string
  consignee_name: string
  consignee_address: string
  consignee_phone: string
  consignee_city: string
  cod_amount: number
  total_weight: number
  status: OrderStatus
  payment_status: PaymentStatus
  invoice_number?: string
  payment_id?: string | null
  created_at: string
  items?: OrderItem[]
  reason?: string | null
  company_id?: string | null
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
  status: OrderStatus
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
