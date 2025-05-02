export type User = {
  id: string
  email: string
  name: string
  role: "admin" | "user"
  active: boolean
  created_at: string
}

export type OrderStatus = "In Process" | "Delivered" | "Return"
export type PaymentStatus = "Yes" | "No"
export type ShipperAdvice = "Reattempt" | "Fake Reason" | "Return Accepted" | "Reattempt with change address"

export type OrderItem = {
  id: string
  order_id: string
  product_description: string
  quantity: number
  weight: number
  created_at: string
}

export type Order = {
  id: string
  order_id: string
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
  totalOrders: number
  totalAmount: number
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
