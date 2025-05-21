export type User = {
  id: string
  email: string
  name: string
  role: "admin" | "user"
  active: boolean
  has_2fa_enabled: boolean
  created_at: string
}

export type OrderStatus = "Delivered"|'Cancelled'|'In Transit'|'Re Attempt'
export type PaymentStatus = 'Cash'|'Online'|'N/A'
export type ShipperAdvice = "Reattempt" | "Fake Reason" | "Return Accepted" | "Reattempt with change address"
export type InvoiceStatus = "Pending" | "Partial" | "Paid" | "Overdue"

export type OrderItem = {
  id: string
  order_id: string
  product_description: string
  product_detail: string  
  quantity: number
  weight: number
  created_at: string
}

export type Order = {
  id: string
  order_id:string
  invoice_id: string
  tracking_id: string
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
  payment_id?: string
  created_at: string
  items?: OrderItem[]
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
  orders?: Order[]
}

export type StatusHistory = {
  id: string
  order_id: string
  status: OrderStatus
  updated_by: string
  created_at: string
}

export type ShipperAdviceHistory = {
  id: string
  order_id: string
  advice: ShipperAdvice
  updated_by: string
  created_at: string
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
