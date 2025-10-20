import { supabase } from "./supabase"
import type { Order, OrderItem } from "@/types"

export async function getNextInvoiceNumber(): Promise<string> {
  const { data, error } = await supabase.rpc("get_next_counter_value", {
    counter_name: "invoice_number",
  })

  if (error) {
    console.error("Error getting next invoice number:", error)
    throw error
  }

  // Format as AJN-INV-000001
  return `AJN-INV-${data.toString().padStart(6, "0")}`
}

export async function getNextTrackingNumber(): Promise<string> {
  const { data, error } = await supabase.rpc("get_next_counter_value", {
    counter_name: "tracking_number",
  })

  if (error) {
    console.error("Error getting next tracking number:", error)
    throw error
  }

  // Format as AJN000001
  return `AJN${data.toString().padStart(6, "0")}`
}

export async function createInvoiceFromOrders(
  orders: Order[],
  items: OrderItem[],
  createdBy: string,
  notes?: string,
  companyId?: string | null,
): Promise<string> {
  // Start a transaction
  const { data: client } = await supabase.rpc("begin_transaction")

  try {
    // Get next invoice number
    const invoiceNumber = await getNextInvoiceNumber()

    // Calculate totals
    const totalOrders = orders.length
    const totalAmount = orders.reduce((sum, order) => sum + order.cod_amount, 0)

    // Create invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .insert({
        invoice_number: invoiceNumber,
        created_by: createdBy,
        total_orders: totalOrders,
        total_amount: totalAmount,
        notes: notes || null,
        status: "Active",
        company_id: companyId ?? null,
      })
      .select("id")
      .single()

    if (invoiceError) throw invoiceError

    // Process each order
    for (const order of orders) {
      // Get next tracking number if not provided
      if (!order.tracking_id) {
        order.tracking_id = await getNextTrackingNumber()
      }

      // Update order with invoice reference
      const { error: orderError } = await supabase
        .from("orders")
        .insert({
          ...order,
          invoice_id: invoice.id,
          invoice_number: invoiceNumber,
          company_id: order.company_id ?? companyId ?? null,
        })

      if (orderError) throw orderError
    }

    // Insert order items
    if (items.length > 0) {
      const itemsWithCompany = items.map((item) => ({
        ...item,
        company_id: item.company_id ?? companyId ?? null,
      }))

      const { error: itemsError } = await supabase.from("order_items").insert(itemsWithCompany)
      if (itemsError) throw itemsError
    }

    // Commit transaction
    await supabase.rpc("commit_transaction", { tid: client })

    return invoiceNumber
  } catch (error) {
    // Rollback transaction on error
    await supabase.rpc("rollback_transaction", { tid: client })
    console.error("Error creating invoice:", error)
    throw error
  }
}
