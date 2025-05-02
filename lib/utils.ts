import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import * as XLSX from "xlsx"
import type { Order, OrderItem } from "@/types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount)
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export async function parseExcelFile(file: File): Promise<{ orders: Order[]; items: OrderItem[] }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: "array" })

        // Assuming the first sheet contains the data
        const worksheet = workbook.Sheets[workbook.SheetNames[0]]
        const jsonData = XLSX.utils.sheet_to_json(worksheet)

        const orders: Order[] = []
        const items: OrderItem[] = []

        jsonData.forEach((row: any, index) => {
          const orderId = crypto.randomUUID()

          // Create order
          const order: Order = {
            id: orderId,
            booking_date: row["Booking Date"] || new Date().toISOString(),
            consignee_name: row["Name"] || "",
            consignee_address: row["Address"] || "",
            consignee_phone: row["Phone number"] || "",
            consignee_city: row["city"] || "",
            cod_amount: Number.parseFloat(row["cod amount"]) || 0,
            total_weight: Number.parseFloat(row["weight"]) || 0,
            status: "In Process",
            payment_status: "No",
            created_at: new Date().toISOString(),
          }

          orders.push(order)

          // Create order item
          const item: OrderItem = {
            id: crypto.randomUUID(),
            order_id: orderId,
            product_description: row["product description"] || "",
            quantity: Number.parseInt(row["qty"]) || 1,
            weight: Number.parseFloat(row["weight"]) || 0,
            created_at: new Date().toISOString(),
          }

          items.push(item)
        })

        resolve({ orders, items })
      } catch (error) {
        reject(error)
      }
    }

    reader.onerror = (error) => reject(error)
    reader.readAsArrayBuffer(file)
  })
}

export async function generatePDF(order: Order): Promise<Blob> {
  // This is a placeholder for PDF generation
  // In a real application, you would use a library like jsPDF or pdfmake
  // For now, we'll just return a simple blob
  const content = `
    Order Summary
    
    Order ID: ${order.id}
    Booking Date: ${formatDate(order.booking_date)}
    Consignee: ${order.consignee_name}
    Address: ${order.consignee_address}
    Phone: ${order.consignee_phone}
    City: ${order.consignee_city}
    COD Amount: ${formatCurrency(order.cod_amount)}
    Status: ${order.status}
    Payment Status: ${order.payment_status}
    ${order.invoice_number ? `Invoice Number: ${order.invoice_number}` : ""}
    ${order.payment_id ? `Payment ID: ${order.payment_id}` : ""}
    
    Items:
    ${
      order.items
        ?.map((item) => `- ${item.product_description} (Qty: ${item.quantity}, Weight: ${item.weight}kg)`)
        .join("\n") || "No items"
    }
  `

  return new Blob([content], { type: "text/plain" })
}

export async function generateExcel(orders: Order[]): Promise<Blob> {
  // This is a placeholder for Excel generation
  // In a real application, you would use a library like xlsx
  const worksheet = XLSX.utils.json_to_sheet(
    orders.map((order) => ({
      "Order ID": order.id,
      "Booking Date": formatDate(order.booking_date),
      "Consignee Name": order.consignee_name,
      "Consignee Address": order.consignee_address,
      "Consignee Phone": order.consignee_phone,
      "Consignee City": order.consignee_city,
      "COD Amount": order.cod_amount,
      "Total Weight": order.total_weight,
      Status: order.status,
      "Payment Status": order.payment_status,
      "Invoice Number": order.invoice_number || "",
      "Payment ID": order.payment_id || "",
    })),
  )

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Orders")

  const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" })
  return new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
}
